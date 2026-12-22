"use server";

import { z } from "zod";
import { validateWorkflowSelection } from "../lib/workflows/repository";
import type { WorkflowOption } from "../lib/workflows/rules";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { AllocationStatus } from "../generated/prisma";
import { prisma } from "../lib/prisma";
import { resolveReportingManagerId } from "../lib/reportingManager";
import {
  ProjectManagerValidationError,
  validateProjectManagers,
} from "../lib/projects/repository";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  removeProjectMemberSchema,
  setMemberEndDateSchema,
  endsBeforeStart,
  toDateOnly,
  END_BEFORE_START,
} from "../lib/finance/projectResourcing";
import { revokeAllocationTaskGrants } from "../lib/tasks/grantRepository";

export interface FinanceProjectMember {
  approvalWorkflowId?: string | null;
  allocationId: string | null;
  memberId: string;
  userId: string;
  name: string;
  roleName: string;
  /** "YYYY-MM-DD"; null when the member has no allocation yet. */
  startDate?: string | null;
  /** "YYYY-MM-DD"; null means open-ended. */
  endDate?: string | null;
  /** Tasks granted to this member on top of the project's own tasks. */
  extraTaskCount?: number;
}

export interface FinanceProjectRow {
  projectManagerId?: string | null;
  employeeCountries?: Record<string, string>;
  approvalWorkflowId?: string | null;
  workflowOptions?: WorkflowOption[];
  id: string;
  projectCode: string;
  name: string;
  clientName: string;
  deliveryManagerId: string | null;
  deliveryManagerName: string | null;
  members: FinanceProjectMember[];
  /** "YYYY-MM-DD"; used as the default end date for new members. */
  projectEndDate?: string | null;
}

type Result<T> =
  | { success: true; data: T }
  | { success: false; error: string; status?: number };

/**
 * Allocation percentages are no longer entered or shown. The database column is
 * still required, so new allocations store this fixed value.
 */
const FULL_ALLOCATION = 100;

export async function assignProjectDeliveryManager(
  input: unknown
): Promise<Result<{ projectId: string }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { projectId, deliveryManagerId } =
      assignDeliveryManagerSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { deliveryManagerId: true, startDate: true, endDate: true },
      });
      if (!project) throw new Error("Project not found");

      const previousDmId = project.deliveryManagerId;
      if (previousDmId === deliveryManagerId) return;
      await validateProjectManagers({ deliveryManagerId }, null);

      // Deactivate the outgoing DM's allocation on this project.
      if (previousDmId) {
        await tx.employeeAllocation.updateMany({
          where: { projectId, employeeId: previousDmId, isActive: true },
          data: { isActive: false },
        });
      }

      await tx.project.update({
        where: { id: projectId },
        data: { deliveryManagerId },
      });

      // Existing members now report to the new DM.
      await tx.employeeAllocation.updateMany({
        where: {
          projectId,
          isActive: true,
          NOT: { employeeId: deliveryManagerId },
        },
        data: { reportingManagerId: deliveryManagerId },
      });

      // Ensure the new DM has an allocation on this project,
      // and always normalize their reportingManagerId to their own org manager.
      const existing = await tx.employeeAllocation.findFirst({
        where: { projectId, employeeId: deliveryManagerId, isActive: true },
      });
      const reportingManagerId = await resolveReportingManagerId(
        tx,
        deliveryManagerId
      );
      if (!existing) {
        await tx.employeeAllocation.create({
          data: {
            employeeId: deliveryManagerId,
            projectId,
            reportingManagerId,
            allocationPercentage: FULL_ALLOCATION,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: project.startDate,
            endDate: project.endDate,
            isActive: true,
          },
        });
      } else {
        await tx.employeeAllocation.update({
          where: { id: existing.id },
          data: { reportingManagerId },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Project",
          entityId: projectId,
          action: "ASSIGN_DELIVERY_MANAGER",
          oldValue: { deliveryManagerId: previousDmId },
          newValue: { deliveryManagerId },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    return { success: true, data: { projectId } };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        status: 400,
        error: error.issues[0]?.message || "Invalid Delivery Manager selection.",
      };
    }
    if (error instanceof ProjectManagerValidationError) {
      return { success: false, status: 400, error: error.message };
    }
    return { success: false, error: (error as Error).message };
  }
}

export async function addProjectMember(
  input: unknown
): Promise<Result<{ projectId: string }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const data = addProjectMemberSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const projectRole = await tx.projectRole.findFirst({ where: { id: data.projectRoleId, isActive: true }, select: { id: true } });
      if (!projectRole) throw new Error("Select an active project role. Refresh the allocation page and try again.");
      await validateWorkflowSelection(data.approvalWorkflowId, tx);
      const project = await tx.project.findUnique({
        where: { id: data.projectId },
        select: { deliveryManagerId: true, endDate: true },
      });
      if (!project) throw new Error("Project not found");
      if (!project.deliveryManagerId) {
        throw new Error(
          "Assign a Delivery Manager to this project before adding members."
        );
      }
      if (data.userId === project.deliveryManagerId) {
        throw new Error(
          "The delivery manager is already on this project and cannot be added as a team member."
        );
      }

      // A member's own end date wins; otherwise they end with the project.
      const endDate = data.endDate ? new Date(data.endDate) : project.endDate;
      if (endsBeforeStart(data.startDate, endDate)) {
        throw new Error(
          `This project ended on ${toDateOnly(endDate)}, before the start date. Choose an earlier start date, or update the project's end date.`
        );
      }

      // ProjectMember is unique on [projectId, userId]; reactivate if present.
      const existingMember = await tx.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: data.projectId, userId: data.userId },
        },
      });
      if (existingMember) {
        await tx.projectMember.update({
          where: { id: existingMember.id },
          data: {
            projectRoleId: data.projectRoleId,
            startDate: new Date(data.startDate),
            endDate,
            isActive: true,
          },
        });
      } else {
        await tx.projectMember.create({
          data: {
            projectId: data.projectId,
            userId: data.userId,
            projectRoleId: data.projectRoleId,
            startDate: new Date(data.startDate),
            endDate,
            isActive: true,
          },
        });
      }

      const existingAlloc = await tx.employeeAllocation.findFirst({
        where: { projectId: data.projectId, employeeId: data.userId, isActive: true },
      });
      if (existingAlloc) {
        await tx.employeeAllocation.update({
          where: { id: existingAlloc.id },
          data: {
            approvalWorkflowId: data.approvalWorkflowId,
            reportingManagerId: project.deliveryManagerId,
            startDate: new Date(data.startDate),
            endDate,
          },
        });
      } else {
        await tx.employeeAllocation.create({
          data: {
            employeeId: data.userId,
            projectId: data.projectId,
            reportingManagerId: project.deliveryManagerId,
            approvalWorkflowId: data.approvalWorkflowId,
            allocationPercentage: FULL_ALLOCATION,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: new Date(data.startDate),
            endDate,
            isActive: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "ProjectMember",
          entityId: data.projectId,
          action: "ADD_MEMBER",
          newValue: {
            userId: data.userId,
            approvalWorkflowId: data.approvalWorkflowId,
            startDate: data.startDate,
            endDate: toDateOnly(endDate),
          },
        },
      });
    }, { isolationLevel: "Serializable" });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");
    return { success: true, data: { projectId: data.projectId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function setMemberEndDate(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { allocationId, endDate } = setMemberEndDateSchema.parse(input);
    const newEnd = endDate ? new Date(endDate) : null;

    let failure: string | null = null;
    await prisma.$transaction(async (tx) => {
      const alloc = await tx.employeeAllocation.findUnique({
        where: { id: allocationId },
        select: { startDate: true, endDate: true, projectId: true, employeeId: true },
      });
      if (!alloc) {
        failure = "Allocation not found";
        return;
      }
      if (endsBeforeStart(alloc.startDate, newEnd)) {
        failure = END_BEFORE_START;
        return;
      }
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: { endDate: newEnd },
      });
      // Keep the project membership in step with the allocation.
      if (alloc.projectId) {
        await tx.projectMember.updateMany({
          where: { projectId: alloc.projectId, userId: alloc.employeeId },
          data: { endDate: newEnd },
        });
      }
      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "EmployeeAllocation",
          entityId: allocationId,
          action: "SET_END_DATE",
          oldValue: { endDate: toDateOnly(alloc.endDate) },
          newValue: { endDate: toDateOnly(newEnd) },
        },
      });
    });
    if (failure) return { success: false, error: failure };

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function removeProjectMember(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { allocationId } = removeProjectMemberSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const alloc = await tx.employeeAllocation.findUnique({
        where: { id: allocationId },
        select: { employeeId: true, projectId: true },
      });
      if (!alloc || !alloc.projectId) {
        throw new Error("Allocation not found");
      }
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: { isActive: false },
      });
      const revokedTaskGrants = await revokeAllocationTaskGrants(tx, allocationId);
      await tx.projectMember.updateMany({
        where: {
          projectId: alloc.projectId,
          userId: alloc.employeeId,
          isActive: true,
        },
        data: { isActive: false },
      });
      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "ProjectMember",
          entityId: alloc.projectId,
          action: "REMOVE_MEMBER",
          oldValue: { employeeId: alloc.employeeId, revokedTaskGrants },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
