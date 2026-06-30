"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { getCurrentUser } from "../lib/auth";
import { isFinanceRole } from "../lib/finance/financeApprovalHelpers";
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

async function requireFinanceUser(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Unauthorized" };
  const roleNames = (user.userRoles || []).map((ur) => ur.role.name);
  if (!isFinanceRole(roleNames)) return { ok: false, error: "Forbidden" };
  return { ok: true, userId: user.id };
}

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

/**
 * Every active allocation grouped by employee, with each employee's total.
 * Over-allocated employees (total > 100%) are surfaced first so finance can
 * rebalance them.
 */
export async function getFinanceAllocations(): Promise<
  Result<{ employees: FinanceEmployeeAllocations[] }>
> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const allocations = await prisma.employeeAllocation.findMany({
      where: { isActive: true },
      include: {
        project: { select: { name: true, projectCode: true } },
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
      orderBy: { allocationPercentage: "desc" },
    });

    const grouped = new Map<string, FinanceEmployeeAllocations>();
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

    // Over-allocated first, then by name.
    employees.sort(
      (a, b) =>
        Number(b.total > 100) - Number(a.total > 100) ||
        b.total - a.total ||
        a.employeeName.localeCompare(b.employeeName)
    );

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
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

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
    revalidatePath("/dashboard/employee/allocations");

    return { success: true, data: { employee: updated } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
