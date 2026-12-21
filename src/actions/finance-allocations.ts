"use server";

import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { MAX_TOTAL_ALLOCATION } from "../lib/allocations/rules";
import { AllocationStatus } from "../generated/prisma";
import {
  scaleAllocationsTo100,
  totalAllocation,
  scaleEmployeeAllocationsSchema,
} from "../lib/finance/allocationScaling";

export interface FinanceAllocationLine {
  id: string;
  projectId: string | null;
  projectName: string;
  projectCode: string;
  allocationStatus: string;
  allocationPercentage: number;
}

export interface FinanceEmployeeAllocations {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  total: number;
  lines: FinanceAllocationLine[];
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

function toLine(a: {
  id: string;
  projectId: string | null;
  allocationStatus: string;
  allocationPercentage: { toString(): string };
  project: { name: string; projectCode: string } | null;
}): FinanceAllocationLine {
  return {
    id: a.id,
    projectId: a.projectId,
    projectName: a.project?.name ?? "Bench",
    projectCode: a.project?.projectCode ?? "BENCH",
    allocationStatus: a.allocationStatus,
    allocationPercentage: Number(a.allocationPercentage),
  };
}

const updateEmployeeAllocationsSchema = z.object({
  employeeId: z.string().min(1, "employeeId is required"),
  allocations: z.array(
    z.object({
      id: z.string().min(1, "allocation ID is required"),
      allocationPercentage: z
        .number()
        .gt(0, "Percentage must be greater than 0")
        .max(100, "Percentage cannot exceed 100"),
    })
  ),
});

/**
 * Every active allocation grouped by employee, with each employee's total.
 * Includes all active employees in the organization so bench capacity is transparent.
 * Over-allocated employees (total > 100%) are surfaced first so finance / DMs can
 * rebalance them.
 */
export async function getFinanceAllocations(): Promise<
  Result<{ employees: FinanceEmployeeAllocations[] }>
> {
  try {
    await requireActionAccess("finance");

    const [allocations, allUsers] = await Promise.all([
      prisma.employeeAllocation.findMany({
        where: { isActive: true },
        include: {
          project: { select: { name: true, projectCode: true } },
          employee: {
            select: { firstName: true, lastName: true, employeeCode: true },
          },
        },
        orderBy: { allocationPercentage: "desc" },
      }),
      prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, firstName: true, lastName: true, employeeCode: true, displayName: true },
        orderBy: { displayName: "asc" },
      }),
    ]);

    const grouped = new Map<string, FinanceEmployeeAllocations>();

    // Initialize all users with 0% project allocation (100% Bench by default)
    for (const u of allUsers) {
      grouped.set(u.id, {
        employeeId: u.id,
        employeeName: u.displayName || `${u.firstName} ${u.lastName}`,
        employeeCode: u.employeeCode,
        total: 0,
        lines: [],
      });
    }

    for (const a of allocations) {
      let group = grouped.get(a.employeeId);
      if (!group) {
        group = {
          employeeId: a.employeeId,
          employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
          employeeCode: a.employee.employeeCode,
          total: 0,
          lines: [],
        };
        grouped.set(a.employeeId, group);
      }
      group.lines.push(toLine(a));
    }

    const employees = [...grouped.values()].map((g) => ({
      ...g,
      total: totalAllocation(g.lines),
    }));

    // Sort: Over-allocated (>100%) first, then partially/fully allocated, then bench, alphabetical
    employees.sort((a, b) => {
      const aOver = a.total > 100;
      const bOver = b.total > 100;
      if (aOver !== bOver) return aOver ? -1 : 1;
      if (a.lines.length > 0 && b.lines.length === 0) return -1;
      if (a.lines.length === 0 && b.lines.length > 0) return 1;
      if (b.total !== a.total) return b.total - a.total;
      return a.employeeName.localeCompare(b.employeeName);
    });

    return { success: true, data: { employees } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Proportionally rebalance one employee's active allocations to sum to 100%.
 * Pure maths lives in scaleAllocationsTo100; this persists the result in a
 * transaction, records an audit entry, and returns the updated group.
 */
export async function scaleEmployeeAllocations(
  input: unknown
): Promise<Result<{ employee: FinanceEmployeeAllocations }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };

    const { employeeId } = scaleEmployeeAllocationsSchema.parse(input);

    const updated = await prisma.$transaction(async (tx) => {
      const allocations = await tx.employeeAllocation.findMany({
        where: { employeeId, isActive: true },
        include: {
          project: { select: { name: true, projectCode: true } },
          employee: {
            select: { firstName: true, lastName: true, employeeCode: true },
          },
        },
        orderBy: { allocationPercentage: "desc" },
      });

      if (allocations.length === 0) {
        throw new Error("This employee has no active allocations to scale.");
      }

      const before = allocations.map((a) => ({
        id: a.id,
        allocationPercentage: Number(a.allocationPercentage),
      }));
      const scaled = scaleAllocationsTo100(before);

      for (const a of before) {
        const next = scaled.get(a.id);
        if (next !== undefined && next !== a.allocationPercentage) {
          await tx.employeeAllocation.update({
            where: { id: a.id },
            data: { allocationPercentage: next },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "EmployeeAllocation",
          entityId: employeeId,
          action: "SCALE_TO_100",
          oldValue: { allocations: before },
          newValue: {
            allocations: before.map((a) => ({
              id: a.id,
              allocationPercentage: scaled.get(a.id) ?? a.allocationPercentage,
            })),
          },
        },
      });

      const employee = allocations[0].employee;
      const lines = allocations.map((a) => ({
        ...toLine(a),
        allocationPercentage:
          scaled.get(a.id) ?? Number(a.allocationPercentage),
      }));

      return {
        employeeId,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        employeeCode: employee.employeeCode,
        total: totalAllocation(lines),
        lines,
      } satisfies FinanceEmployeeAllocations;
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");

    return { success: true, data: { employee: updated } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Custom multi-allocation update for an employee across their project lines.
 */
export async function updateEmployeeAllocations(
  input: unknown
): Promise<Result<{ employee: FinanceEmployeeAllocations }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };

    const { employeeId, allocations } = updateEmployeeAllocationsSchema.parse(input);

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of allocations) {
        // Scoped to the employee so an id from someone else's allocation is ignored.
        const { count } = await tx.employeeAllocation.updateMany({
          where: { id: item.id, employeeId, isActive: true },
          data: { allocationPercentage: item.allocationPercentage },
        });
        if (count === 0) throw new Error("Allocation not found for this employee.");
      }

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "EmployeeAllocation",
          entityId: employeeId,
          action: "UPDATE_MULTI_ALLOCATIONS",
          newValue: { allocations },
        },
      });

      const all = await tx.employeeAllocation.findMany({
        where: { employeeId, isActive: true },
        include: {
          project: { select: { name: true, projectCode: true } },
          employee: {
            select: { firstName: true, lastName: true, employeeCode: true },
          },
        },
        orderBy: { allocationPercentage: "desc" },
      });

      const projectTotal = all
        .filter((a) => a.allocationStatus === AllocationStatus.PROJECT)
        .reduce((sum, a) => sum + Number(a.allocationPercentage), 0);
      const roundedTotal = Math.round(projectTotal * 100) / 100;
      if (roundedTotal > MAX_TOTAL_ALLOCATION) {
        throw new Error(`Project allocations must add up to ${MAX_TOTAL_ALLOCATION}% or less; these add up to ${roundedTotal}%.`);
      }

      const employee = all[0]?.employee;
      const lines = all.map((a) => toLine(a));

      return {
        employeeId,
        employeeName: employee ? `${employee.firstName} ${employee.lastName}` : "Employee",
        employeeCode: employee?.employeeCode ?? "",
        total: totalAllocation(lines),
        lines,
      } satisfies FinanceEmployeeAllocations;
    });

    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee/projects");

    return { success: true, data: { employee: updated } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
