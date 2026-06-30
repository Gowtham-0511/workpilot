"use server";

import { revalidatePath } from "next/cache";
import { Prisma, AllocationStatus } from "../generated/prisma";
import { prisma } from "../lib/prisma";
import { getCurrentUser } from "../lib/auth";
import { isFinanceRole } from "../lib/finance/financeApprovalHelpers";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
} from "../lib/finance/projectResourcing";

export interface FinanceProjectMember {
  allocationId: string | null;
  memberId: string;
  userId: string;
  name: string;
  roleName: string;
  allocationPercentage: number;
}

export interface FinanceProjectRow {
  id: string;
  projectCode: string;
  name: string;
  clientName: string;
  deliveryManagerId: string | null;
  deliveryManagerName: string | null;
  members: FinanceProjectMember[];
  totalAllocated: number;
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

async function requireFinanceUser(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Unauthorized" };
  const roleNames = (user.userRoles || []).map((ur) => ur.role.name);
  if (!isFinanceRole(roleNames)) return { ok: false, error: "Forbidden" };
  return { ok: true, userId: user.id };
}

async function resolveReportingManagerId(
  tx: Prisma.TransactionClient,
  employeeId: string
): Promise<string> {
  const reporting = await tx.employeeReporting.findFirst({
    where: { employeeId, isActive: true },
    orderBy: { effectiveFrom: "desc" },
  });
  if (reporting?.managerId) return reporting.managerId;
  const fallbackMgr = await tx.user.findFirst({
    where: {
      isActive: true,
      userRoles: { some: { role: { name: { in: ["TMG", "Admin"] } } } },
    },
  });
  return fallbackMgr?.id ?? employeeId;
}

export async function getFinanceProjects(): Promise<
  Result<{ projects: FinanceProjectRow[] }>
> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const projects = await prisma.project.findMany({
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
          select: { id: true, employeeId: true, allocationPercentage: true },
        },
      },
      orderBy: { projectCode: "asc" },
    });

    const rows: FinanceProjectRow[] = projects.map((p) => {
      const allocByUser = new Map(
        p.allocations.map((a) => [
          a.employeeId,
          { id: a.id, pct: Number(a.allocationPercentage) },
        ])
      );
      const members: FinanceProjectMember[] = p.members.map((m) => {
        const alloc = allocByUser.get(m.userId);
        return {
          allocationId: alloc?.id ?? null,
          memberId: m.id,
          userId: m.userId,
          name: m.user.displayName,
          roleName: m.projectRole.name,
          allocationPercentage: alloc?.pct ?? 0,
        };
      });
      return {
        id: p.id,
        projectCode: p.projectCode,
        name: p.name,
        clientName: p.client.name,
        deliveryManagerId: p.deliveryManagerId,
        deliveryManagerName: p.deliveryManager?.displayName ?? null,
        members,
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
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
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
    return { success: false, error: (error as Error).message };
  }
}

export async function addProjectMember(
  input: unknown
): Promise<Result<{ projectId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const data = addProjectMemberSchema.parse(input);

    await prisma.$transaction(async (tx) => {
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
            allocationPercentage: data.allocationPercentage,
            reportingManagerId: project.deliveryManagerId,
          },
        });
      } else {
        await tx.employeeAllocation.create({
          data: {
            employeeId: data.userId,
            projectId: data.projectId,
            reportingManagerId: project.deliveryManagerId,
            allocationPercentage: data.allocationPercentage,
            allocationStatus: AllocationStatus.PROJECT,
            startDate: new Date(data.startDate),
            endDate: project.endDate,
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
            allocationPercentage: data.allocationPercentage,
          },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { projectId: data.projectId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function setMemberAllocation(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { allocationId, allocationPercentage } =
      setMemberAllocationSchema.parse(input);

    let notFound = false;
    await prisma.$transaction(async (tx) => {
      const alloc = await tx.employeeAllocation.findUnique({
        where: { id: allocationId },
        select: { allocationPercentage: true },
      });
      if (!alloc) {
        notFound = true;
        return;
      }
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
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function removeProjectMember(
  input: unknown
): Promise<Result<{ allocationId: string }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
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
          oldValue: { employeeId: alloc.employeeId },
        },
      });
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/allocations");
    return { success: true, data: { allocationId } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
