"use server";

import { z } from "zod";
import { loadWorkflowCatalog } from "../lib/workflows/service";
import { validateWorkflowSelection } from "../lib/workflows/repository";
import type { WorkflowOption } from "../lib/workflows/rules";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { AllocationStatus, type Prisma } from "../generated/prisma";
import { allocationCapacityIssue } from "../lib/allocations/rules";
import { prisma } from "../lib/prisma";
import { resolveReportingManagerId } from "../lib/reportingManager";
import {
  ProjectManagerValidationError,
  validateProjectManagers,
} from "../lib/projects/repository";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
  setMemberEndDateSchema,
  endsBeforeStart,
  toDateOnly,
  END_BEFORE_START,
} from "../lib/finance/projectResourcing";
import { scaleAllocationsTo100 } from "../lib/finance/allocationScaling";
import { revokeAllocationTaskGrants } from "../lib/tasks/grantRepository";

export interface FinanceProjectMember {
  approvalWorkflowId?: string | null;
  allocationId: string | null;
  memberId: string;
  userId: string;
  name: string;
  roleName: string;
  allocationPercentage: number;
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
  totalAllocated: number;
  /** "YYYY-MM-DD"; used as the default end date for new members. */
  projectEndDate?: string | null;
}

type Result<T> =
  | { success: true; data: T }
  | { success: false; error: string; status?: number };

/** Sum of the employee's other active project allocations (bench excluded). */
async function otherProjectAllocation(
  tx: Prisma.TransactionClient,
  employeeId: string,
  excludeAllocationId?: string,
  excludeProjectId?: string
): Promise<number> {
  const others = await tx.employeeAllocation.findMany({
    where: {
      employeeId,
      isActive: true,
      allocationStatus: AllocationStatus.PROJECT,
      ...(excludeAllocationId ? { id: { not: excludeAllocationId } } : {}),
      ...(excludeProjectId ? { NOT: { projectId: excludeProjectId } } : {}),
    },
    select: { allocationPercentage: true },
  });
  return Math.round(others.reduce((sum, a) => sum + Number(a.allocationPercentage), 0) * 100) / 100;
}

export async function getFinanceProjects(): Promise<
  Result<{ projects: FinanceProjectRow[] }>
> {
  try {
    await requireActionAccess("finance");

    const [projects, allUsers, allProjectAllocations, workflowCatalog] = await Promise.all([
      prisma.project.findMany({
        where: { isActive: true },
        include: {
          client: { select: { name: true } },
          deliveryManager: { select: { id: true, displayName: true } },
          members: {
            where: { isActive: true },
            include: {
              user: { select: { displayName: true } },
              projectRole: { select: { name: true } },
            },
          },
          allocations: {
            where: { isActive: true, allocationStatus: AllocationStatus.PROJECT },
            select: { id: true, employeeId: true, allocationPercentage: true, approvalWorkflowId: true, startDate: true, endDate: true },
          },
        },
        orderBy: { projectCode: "asc" },
      }),
      prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, displayName: true, firstName: true, lastName: true, country: { select: { code: true } } },
      }),
      prisma.employeeAllocation.findMany({
        where: { isActive: true, allocationStatus: AllocationStatus.PROJECT },
        select: { employeeId: true, allocationPercentage: true },
      }),
      loadWorkflowCatalog(),
    ]);

    // Calculate total project allocations per employee
    const employeeProjectTotals = new Map<string, number>();
    for (const alloc of allProjectAllocations) {
      const current = employeeProjectTotals.get(alloc.employeeId) ?? 0;
      employeeProjectTotals.set(
        alloc.employeeId,
        current + Number(alloc.allocationPercentage)
      );
    }

    const rows: FinanceProjectRow[] = projects.map((p) => {
      const allocByUser = new Map(
        p.allocations.map((a) => [
          a.employeeId,
          { id: a.id, pct: Number(a.allocationPercentage), workflowId: a.approvalWorkflowId, startDate: toDateOnly(a.startDate), endDate: toDateOnly(a.endDate) },
        ])
      );
      const members: FinanceProjectMember[] = p.members
        .filter((m) => m.userId !== p.deliveryManagerId)
        .map((m) => {
          const alloc = allocByUser.get(m.userId);
          return {
            allocationId: alloc?.id ?? null,
            approvalWorkflowId: alloc?.workflowId ?? null,
            memberId: m.id,
            userId: m.userId,
            name: m.user.displayName,
            roleName: m.projectRole.name,
            allocationPercentage: alloc?.pct ?? 0,
            startDate: alloc?.startDate ?? null,
            endDate: alloc?.endDate ?? null,
          };
        });

      // Also include any active employee allocations for this project (excluding the DM) not explicitly listed in ProjectMember
      const memberUserIds = new Set(members.map((m) => m.userId));
      if (p.deliveryManagerId) {
        memberUserIds.add(p.deliveryManagerId);
      }
      for (const a of p.allocations) {
        if (!memberUserIds.has(a.employeeId) && a.employeeId !== p.deliveryManagerId) {
          const user = allUsers.find((u) => u.id === a.employeeId);
          if (user) {
            members.push({
              allocationId: a.id,
              approvalWorkflowId: a.approvalWorkflowId,
              memberId: `alloc-${a.id}`,
              userId: a.employeeId,
              name: user.displayName || `${user.firstName} ${user.lastName}`,
              roleName: "Team Member",
              allocationPercentage: Number(a.allocationPercentage),
              startDate: toDateOnly(a.startDate),
              endDate: toDateOnly(a.endDate),
            });
            memberUserIds.add(a.employeeId);
          }
        }
      }

      return {
        id: p.id,
        projectCode: p.projectCode,
        approvalWorkflowId: p.approvalWorkflowId,
        projectManagerId: p.projectManagerId,
        employeeCountries: Object.fromEntries(allUsers.map(user => [user.id, user.country.code])),
        workflowOptions: workflowCatalog.filter(workflow => workflow.isActive),
        name: p.name,
        clientName: p.client.name,
        deliveryManagerId: p.deliveryManagerId,
        deliveryManagerName: p.deliveryManager?.displayName ?? null,
        members,
        projectEndDate: toDateOnly(p.endDate),
        totalAllocated:
          Math.round(
            members.reduce((s, m) => s + m.allocationPercentage, 0) * 100
          ) / 100,
      };
    });

    return { success: true, data: { projects: rows } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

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

      // Ensure the new DM has a 100%-or-existing allocation on this project,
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
            allocationPercentage: 100,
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
          "The delivery manager is already allocated to this project at 100% and cannot be added as a team member."
        );
      }

      // A member's own end date wins; otherwise they end with the project.
      const endDate = data.endDate ? new Date(data.endDate) : project.endDate;
      if (endsBeforeStart(data.startDate, endDate)) {
        throw new Error(
          "The project ends before this start date. Pick an end date for the member."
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

      const capacityIssue = allocationCapacityIssue(
        await otherProjectAllocation(tx, data.userId, undefined, data.projectId),
        data.allocationPercentage
      );
      if (capacityIssue) throw new Error(capacityIssue);

      const existingAlloc = await tx.employeeAllocation.findFirst({
        where: { projectId: data.projectId, employeeId: data.userId, isActive: true },
      });
      if (existingAlloc) {
        await tx.employeeAllocation.update({
          where: { id: existingAlloc.id },
          data: {
            approvalWorkflowId: data.approvalWorkflowId,
            allocationPercentage: data.allocationPercentage,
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
            allocationPercentage: data.allocationPercentage,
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
            allocationPercentage: data.allocationPercentage,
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

export async function setMemberAllocation(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { allocationId, allocationPercentage } =
      setMemberAllocationSchema.parse(input);

    let notFound = false;
    await prisma.$transaction(async (tx) => {
      const alloc = await tx.employeeAllocation.findUnique({
        where: { id: allocationId },
        select: { allocationPercentage: true, employeeId: true },
      });
      if (!alloc) {
        notFound = true;
        return;
      }
      const capacityIssue = allocationCapacityIssue(
        await otherProjectAllocation(tx, alloc.employeeId, allocationId),
        allocationPercentage
      );
      if (capacityIssue) throw new Error(capacityIssue);
      await tx.employeeAllocation.update({
        where: { id: allocationId },
        data: { allocationPercentage },
      });
      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "EmployeeAllocation",
          entityId: allocationId,
          action: "SET_ALLOCATION",
          oldValue: { allocationPercentage: Number(alloc.allocationPercentage) },
          newValue: { allocationPercentage },
        },
      });
    });
    if (notFound) return { success: false, error: "Allocation not found" };

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");
    return { success: true, data: { allocationId } };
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
      // Automatically rebalance remaining active project allocations for this employee to 100%
      const remainingAllocations = await tx.employeeAllocation.findMany({
        where: {
          employeeId: alloc.employeeId,
          isActive: true,
          allocationStatus: AllocationStatus.PROJECT,
        },
        select: { id: true, allocationPercentage: true },
      });

      if (remainingAllocations.length === 1) {
        await tx.employeeAllocation.update({
          where: { id: remainingAllocations[0].id },
          data: { allocationPercentage: 100 },
        });
      } else if (remainingAllocations.length > 1) {
        const scalable = remainingAllocations.map((a) => ({
          id: a.id,
          allocationPercentage: Number(a.allocationPercentage),
        }));
        const scaled = scaleAllocationsTo100(scalable);
        for (const [id, pct] of scaled.entries()) {
          await tx.employeeAllocation.update({
            where: { id },
            data: { allocationPercentage: pct },
          });
        }
      }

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
