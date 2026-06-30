"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import { getCurrentUser } from "../lib/auth";
import {
  ApprovalStatus,
  TimesheetStatus,
  LeaveStatus,
} from "../generated/prisma";
import {
  computeTimesheetHeaderStatus,
  isFinanceRole,
  financeDecisionSchema,
  financeTimesheetFilterSchema,
  financeLeaveFilterSchema,
} from "../lib/finance/financeApprovalHelpers";

export interface FinanceTimesheetRow {
  id: string;
  employeeName: string;
  employeeId: string;
  weekStart: Date;
  weekEnd: Date;
  totalHours: number;
  status: TimesheetStatus;
  submittedAt: Date | null;
}

export interface FinanceLeaveRow {
  id: string;
  employeeName: string;
  employeeId: string;
  leaveType: string;
  fromDate: Date;
  toDate: Date;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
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

function dateRangeWhere(fromDate?: string, toDate?: string) {
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) range.gte = new Date(fromDate);
  if (toDate) range.lte = new Date(toDate);
  return Object.keys(range).length ? range : undefined;
}

export async function getFinanceTimesheets(
  filter: unknown
): Promise<Result<{ rows: FinanceTimesheetRow[]; total: number }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const f = financeTimesheetFilterSchema.parse(filter ?? {});
    const weekRange = dateRangeWhere(f.fromDate, f.toDate);
    const where = {
      isActive: true,
      ...(f.status ? { status: f.status as TimesheetStatus } : {}),
      ...(f.employeeId ? { employeeId: f.employeeId } : {}),
      ...(weekRange ? { weekStart: weekRange } : {}),
    };

    const [headers, total] = await Promise.all([
      prisma.timesheetHeader.findMany({
        where,
        include: {
          employee: true,
          days: { select: { loggedHours: true } },
        },
        orderBy: { weekStart: "desc" },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.timesheetHeader.count({ where }),
    ]);

    const rows: FinanceTimesheetRow[] = headers.map((h) => {
      // Use the stored loggedHours per day (which includes auto-filled holiday
      // and approved-leave hours) so the total matches what the employee sees
      // rather than under-counting weeks with holidays or leave.
      const totalHours = h.days.reduce(
        (sum, d) => sum + Number(d.loggedHours),
        0
      );
      return {
        id: h.id,
        employeeName: `${h.employee.firstName} ${h.employee.lastName}`,
        employeeId: h.employeeId,
        weekStart: h.weekStart,
        weekEnd: h.weekEnd,
        totalHours,
        status: h.status,
        submittedAt: h.submittedAt,
      };
    });

    return { success: true, data: { rows, total } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function getFinanceLeaves(
  filter: unknown
): Promise<Result<{ rows: FinanceLeaveRow[]; total: number }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };

    const f = financeLeaveFilterSchema.parse(filter ?? {});
    const dateRange = dateRangeWhere(f.fromDate, f.toDate);
    const where = {
      isActive: true,
      ...(f.status ? { status: f.status as LeaveStatus } : {}),
      ...(f.employeeId ? { employeeId: f.employeeId } : {}),
      ...(dateRange ? { fromDate: dateRange } : {}),
    };

    const [leaves, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        include: { employee: true, leaveType: true },
        orderBy: { createdAt: "desc" },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.leaveRequest.count({ where }),
    ]);

    const rows: FinanceLeaveRow[] = leaves.map((l) => ({
      id: l.id,
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      employeeId: l.employeeId,
      leaveType: l.leaveType.name,
      fromDate: l.fromDate,
      toDate: l.toDate,
      totalDays: Number(l.totalDays),
      reason: l.reason || "No reason specified",
      status: l.status,
    }));

    return { success: true, data: { rows, total } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceTimesheetDecision(
  headerId: string,
  input: unknown
): Promise<Result<{ status: TimesheetStatus }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { action, comments } = financeDecisionSchema.parse(input);

    const entryStatus =
      action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const finalStatus = await prisma.$transaction(async (tx) => {
      const header = await tx.timesheetHeader.findUnique({
        where: { id: headerId },
        include: { days: { include: { entries: true } } },
      });
      if (!header) throw new Error("Timesheet not found");

      for (const day of header.days) {
        for (const entry of day.entries) {
          // Override every entry regardless of project or prior status.
          await tx.timesheetEntry.update({
            where: { id: entry.id },
            data: { approvalStatus: entryStatus },
          });
          // Append a new approval row (prior rows are preserved -> history kept).
          await tx.timesheetApproval.create({
            data: {
              timesheetHeaderId: header.id,
              timesheetEntryId: entry.id,
              approverId: auth.userId,
              status: entryStatus,
              comments,
              approvedAt: new Date(),
            },
          });
        }
      }

      const allEntryStatuses = header.days.flatMap((d) =>
        d.entries.map(() => entryStatus)
      );
      // A timesheet can have zero entries (e.g. submitted with only auto-filled
      // holiday/leave hours and no project rows). With no entry statuses to
      // derive from, computeTimesheetHeaderStatus() defaults to
      // PARTIALLY_APPROVED, which would leave the header stuck regardless of the
      // decision. Since the finance override applies to the whole header, follow
      // the decision directly in that case.
      const status =
        allEntryStatuses.length === 0
          ? action === "APPROVE"
            ? TimesheetStatus.APPROVED
            : TimesheetStatus.REJECTED
          : computeTimesheetHeaderStatus(allEntryStatuses);

      await tx.timesheetHeader.update({
        where: { id: header.id },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Timesheet",
          entityId: header.id,
          action,
          newValue: { comment: comments ?? null, financeOverride: true },
        },
      });

      return status;
    });

    revalidatePath("/dashboard/finance/timesheet-approvals");
    return { success: true, data: { status: finalStatus } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceLeaveDecision(
  leaveId: string,
  input: unknown
): Promise<Result<{ status: LeaveStatus }>> {
  try {
    const auth = await requireFinanceUser();
    if (!auth.ok) return { success: false, error: auth.error };
    const { action, comments } = financeDecisionSchema.parse(input);

    const status =
      action === "APPROVE" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED;

    await prisma.$transaction(async (tx) => {
      const leave = await tx.leaveRequest.findUnique({ where: { id: leaveId } });
      if (!leave) throw new Error("Leave request not found");

      await tx.leaveRequest.update({
        where: { id: leaveId },
        data: { status, approvedById: auth.userId },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.userId,
          entity: "Leave",
          entityId: leaveId,
          action,
          newValue: { comment: comments ?? null, financeOverride: true },
        },
      });
    });

    revalidatePath("/dashboard/finance/leave-approvals");
    return { success: true, data: { status } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceBulkTimesheetDecision(
  headerIds: string[],
  input: unknown
): Promise<Result<{ processed: number }>> {
  let processed = 0;
  for (const id of headerIds) {
    const res = await submitFinanceTimesheetDecision(id, input);
    if (!res.success) return { success: false, error: res.error };
    processed += 1;
  }
  return { success: true, data: { processed } };
}

export async function submitFinanceBulkLeaveDecision(
  leaveIds: string[],
  input: unknown
): Promise<Result<{ processed: number }>> {
  let processed = 0;
  for (const id of leaveIds) {
    const res = await submitFinanceLeaveDecision(id, input);
    if (!res.success) return { success: false, error: res.error };
    processed += 1;
  }
  return { success: true, data: { processed } };
}
