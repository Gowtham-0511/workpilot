"use server";

import { leaveDescription } from "../lib/leave/rules";

import { requireActionAccess } from "../lib/auth/actionAuthorization";
import { assertNotSelfApproval } from "../lib/approvals/routing";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  ApprovalStatus,
  TimesheetStatus,
  LeaveStatus,
  NotificationType,
  NotificationStatus,
} from "../generated/prisma";
import {
  computeTimesheetHeaderStatus,
  financeDecisionSchema,
  financeTimesheetFilterSchema,
  financeLeaveFilterSchema,
} from "../lib/finance/financeApprovalHelpers";
import { getTimesheetStartDate } from "@/lib/settings";

export interface FinanceTimesheetEntryDetail {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  activityName: string;
  hours: number;
  billingType: string;
  description: string;
  approvalStatus: ApprovalStatus;
}

export interface FinanceTimesheetDayDetail {
  id: string;
  workDate: Date;
  loggedHours: number;
  expectedHours: number;
  isHoliday: boolean;
  isLeave: boolean;
  holidayName: string | null;
  entries: FinanceTimesheetEntryDetail[];
}

export interface FinanceTimesheetRow {
  id: string;
  employeeName: string;
  employeeId: string;
  employeeCode: string;
  employeeEmail: string;
  departmentName?: string;
  designationName?: string;
  weekStart: Date;
  weekEnd: Date;
  totalHours: number;
  expectedHours: number;
  status: TimesheetStatus;
  submittedAt: Date | null;
  createdAt: Date;
  days: FinanceTimesheetDayDetail[];
}

export interface FinanceTimesheetStats {
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  overdueCount: number;
  totalHours: number;
}

export interface FinanceLeaveRow {
  id: string;
  employeeName: string;
  employeeId: string;
  employeeCode: string;
  employeeEmail: string;
  departmentName?: string;
  designationName?: string;
  leaveType: string;
  leaveTypeCode: string;
  isPaid: boolean;
  fromDate: Date;
  toDate: Date;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  approvedByName?: string;
  createdAt: Date;
}

export interface FinanceLeaveStats {
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalDays: number;
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

function dateRangeWhere(fromDate?: string, toDate?: string) {
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) {
    const d = new Date(fromDate);
    d.setHours(0, 0, 0, 0);
    range.gte = d;
  }
  if (toDate) {
    const d = new Date(toDate);
    d.setHours(23, 59, 59, 999);
    range.lte = d;
  }
  return Object.keys(range).length ? range : undefined;
}

export async function getFinanceTimesheets(
  filter: unknown
): Promise<Result<{ rows: FinanceTimesheetRow[]; total: number; stats: FinanceTimesheetStats }>> {
  try {
    const auth = await requireActionAccess("finance");

    const f = financeTimesheetFilterSchema.parse(filter ?? {});
    const weekRange = dateRangeWhere(f.fromDate, f.toDate);

    const searchFilter =
      f.search && f.search.trim().length > 0
        ? {
            employee: {
              OR: [
                { firstName: { contains: f.search.trim(), mode: "insensitive" as const } },
                { lastName: { contains: f.search.trim(), mode: "insensitive" as const } },
                { email: { contains: f.search.trim(), mode: "insensitive" as const } },
                { employeeCode: { contains: f.search.trim(), mode: "insensitive" as const } },
              ],
            },
          }
        : {};

    const isOverdueFilter = f.status === "OVERDUE";
    const statusFilter =
      f.status && f.status !== "ALL" && f.status !== "OVERDUE"
        ? { status: f.status as TimesheetStatus }
        : isOverdueFilter
        ? { status: { in: [TimesheetStatus.DRAFT, TimesheetStatus.OVERDUE] } }
        : {};

    const where = {
      isActive: true,
      AND: [
        { employeeId: { not: auth.id } },
        ...(f.employeeId ? [{ employeeId: f.employeeId }] : []),
      ],
      ...statusFilter,
      ...(weekRange ? { weekStart: weekRange } : {}),
      ...searchFilter,
    };

    const [headers, total] = await Promise.all([
      prisma.timesheetHeader.findMany({
        where,
        include: {
          employee: {
            include: {
              department: { select: { name: true } },
              designation: { select: { name: true } },
            },
          },
          days: {
            where: { isActive: true },
            include: {
              entries: {
                where: { isActive: true },
                include: {
                  project: { select: { id: true, name: true, projectCode: true } },
                  projectActivity: { select: { id: true, name: true } },
                },
              },
            },
            orderBy: { workDate: "asc" },
          },
        },
        orderBy: [{ weekStart: "desc" }, { createdAt: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.timesheetHeader.count({ where }),
    ]);

    const rows: FinanceTimesheetRow[] = headers.map((h) => {
      const totalHours = h.days.reduce(
        (sum, d) => sum + Number(d.loggedHours),
        0
      );
      const days: FinanceTimesheetDayDetail[] = h.days.map((d) => ({
        id: d.id,
        workDate: d.workDate,
        loggedHours: Number(d.loggedHours),
        expectedHours: Number(d.expectedHours),
        isHoliday: d.isHoliday,
        isLeave: d.isLeave,
        holidayName: d.holidayName,
        entries: d.entries.map((e) => ({
          id: e.id,
          projectId: e.projectId,
          projectName: e.project?.name || "General Work",
          projectCode: e.project?.projectCode || "",
          activityName: e.projectActivity?.name || "",
          hours: Number(e.hours),
          billingType: e.billingType,
          description: e.description || "",
          approvalStatus: e.approvalStatus,
        })),
      }));

      return {
        id: h.id,
        employeeName: `${h.employee.firstName} ${h.employee.lastName}`,
        employeeId: h.employeeId,
        employeeCode: h.employee.employeeCode,
        employeeEmail: h.employee.email,
        departmentName: h.employee.department?.name,
        designationName: h.employee.designation?.name,
        weekStart: h.weekStart,
        weekEnd: h.weekEnd,
        totalHours,
        expectedHours: Number(h.expectedHours),
        status: h.status,
        submittedAt: h.submittedAt,
        createdAt: h.createdAt,
        days,
      };
    });

    // Check for missing / uninitiated timesheets for all active workforce members
    const now = new Date();
    const timesheetStartDate = await getTimesheetStartDate();

    if (f.fromDate && f.toDate && f.fromDate !== "ALL_TIME") {
      const startW = new Date(f.fromDate);
      const endW = new Date(f.toDate);

      const isPastPeriod = endW < now;
      const isBeforeStart = timesheetStartDate && endW < timesheetStartDate;
      const statusValue = f.status || "ALL";
      const shouldIncludeUninitiated =
        !isBeforeStart &&
        (statusValue === "ALL" ||
          (isPastPeriod && statusValue === "OVERDUE") ||
          (!isPastPeriod && statusValue === "DRAFT"));

      if (shouldIncludeUninitiated) {
        const activeEmployees = await prisma.user.findMany({
          where: {
            isActive: true,
            status: "ACTIVE",
            AND: [
              { id: { not: auth.id } },
              ...(f.employeeId ? [{ id: f.employeeId }] : []),
            ],
            ...(searchFilter.employee ? searchFilter.employee : {}),
          },
          include: {
            department: { select: { name: true } },
            designation: { select: { name: true } },
          },
          orderBy: {
            firstName: "asc",
          },
        });

        const existingEmpIds = new Set(rows.map((r) => r.employeeId));

        for (const emp of activeEmployees) {
          if (!existingEmpIds.has(emp.id) && (!emp.joiningDate || new Date(emp.joiningDate) <= endW)) {
            rows.push({
              id: `missing_${emp.id}_${startW.getTime()}`,
              employeeName: `${emp.firstName} ${emp.lastName}`,
              employeeId: emp.id,
              employeeCode: emp.employeeCode,
              employeeEmail: emp.email,
              departmentName: emp.department?.name,
              designationName: emp.designation?.name,
              weekStart: startW,
              weekEnd: endW,
              totalHours: 0,
              expectedHours: 40,
              status: isPastPeriod ? TimesheetStatus.OVERDUE : TimesheetStatus.DRAFT,
              submittedAt: null,
              createdAt: startW,
              days: [],
            });
          }
        }
      }
    }

    const stats: FinanceTimesheetStats = {
      totalCount: rows.length,
      pendingCount: rows.filter(
        (r) => r.status === "SUBMITTED" || r.status === "PARTIALLY_APPROVED"
      ).length,
      approvedCount: rows.filter((r) => r.status === "APPROVED").length,
      rejectedCount: rows.filter((r) => r.status === "REJECTED").length,
      overdueCount: rows.filter(
        (r) =>
          (r.status === "DRAFT" || r.status === "OVERDUE") &&
          new Date(r.weekEnd) < now &&
          (!timesheetStartDate || new Date(r.weekEnd) >= timesheetStartDate)
      ).length,
      totalHours: rows.reduce((sum, r) => sum + r.totalHours, 0),
    };

    return { success: true, data: { rows, total: rows.length, stats } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Send an in-app reminder notification from Finance Operations
 */
export async function sendFinanceTimesheetReminder(data: {
  employeeId: string;
  weekEndingDate: string;
}) {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };

    const financeUser = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { firstName: true, lastName: true },
    });
    const senderName = financeUser
      ? `${financeUser.firstName} ${financeUser.lastName} (Finance Team)`
      : "Finance Operations";

    await prisma.notification.create({
      data: {
        userId: data.employeeId,
        type: NotificationType.IN_APP,
        title: "Finance Timesheet Submission Reminder",
        message: `${senderName} has requested you submit your timesheet for the period ending ${new Date(
          data.weekEndingDate
        ).toLocaleDateString()}. Please log your hours to avoid payroll and billing delays.`,
        status: NotificationStatus.SENT,
      },
    });

    revalidatePath("/dashboard/finance/timesheet-approvals");
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function getFinanceLeaves(
  filter: unknown
): Promise<Result<{ rows: FinanceLeaveRow[]; total: number; stats: FinanceLeaveStats }>> {
  try {
    const auth = await requireActionAccess("finance");

    const f = financeLeaveFilterSchema.parse(filter ?? {});
    const dateRange = dateRangeWhere(f.fromDate, f.toDate);

    const searchFilter =
      f.search && f.search.trim().length > 0
        ? {
            employee: {
              OR: [
                { firstName: { contains: f.search.trim(), mode: "insensitive" as const } },
                { lastName: { contains: f.search.trim(), mode: "insensitive" as const } },
                { email: { contains: f.search.trim(), mode: "insensitive" as const } },
                { employeeCode: { contains: f.search.trim(), mode: "insensitive" as const } },
              ],
            },
          }
        : {};

    const statusFilter =
      f.status && f.status !== "ALL"
        ? { status: f.status as LeaveStatus }
        : {};

    const where = {
      isActive: true,
      AND: [
        { employeeId: { not: auth.id } },
        ...(f.employeeId ? [{ employeeId: f.employeeId }] : []),
      ],
      ...statusFilter,
      ...(dateRange ? { fromDate: dateRange } : {}),
      ...searchFilter,
    };

    const [leaves, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        include: {
          employee: {
            include: {
              department: { select: { name: true } },
              designation: { select: { name: true } },
            },
          },
          leaveType: true,
          approvedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ fromDate: "desc" }, { createdAt: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.leaveRequest.count({ where }),
    ]);

    const rows: FinanceLeaveRow[] = leaves.map((l) => ({
      id: l.id,
      employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
      employeeId: l.employeeId,
      employeeCode: l.employee.employeeCode,
      employeeEmail: l.employee.email,
      departmentName: l.employee.department?.name,
      designationName: l.employee.designation?.name,
      leaveType: leaveDescription(l.leaveType.name, l.leaveType.code, Number(l.totalDays)),
      leaveTypeCode: l.leaveType.code,
      isPaid: l.leaveType.isPaid,
      fromDate: l.fromDate,
      toDate: l.toDate,
      totalDays: Number(l.totalDays),
      reason: l.reason || "No reason specified",
      status: l.status,
      approvedByName: l.approvedBy
        ? `${l.approvedBy.firstName} ${l.approvedBy.lastName}`
        : undefined,
      createdAt: l.createdAt,
    }));

    const stats: FinanceLeaveStats = {
      totalCount: rows.length,
      pendingCount: rows.filter((r) => r.status === "PENDING").length,
      approvedCount: rows.filter((r) => r.status === "APPROVED").length,
      rejectedCount: rows.filter((r) => r.status === "REJECTED").length,
      totalDays: rows.reduce((sum, r) => sum + r.totalDays, 0),
    };

    return { success: true, data: { rows, total, stats } };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function submitFinanceTimesheetDecision(
  headerId: string,
  input: unknown
): Promise<Result<{ status: TimesheetStatus }>> {
  try {
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { action, comments } = financeDecisionSchema.parse(input);

    const entryStatus =
      action === "APPROVE" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const finalStatus = await prisma.$transaction(async (tx) => {
      const header = await tx.timesheetHeader.findUnique({
        where: { id: headerId },
        include: { days: { include: { entries: true } } },
      });
      if (!header) throw new Error("Timesheet not found");
      assertNotSelfApproval(header.employeeId, auth.userId);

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
    const auth = { userId: (await requireActionAccess("finance")).id };
    const { action, comments } = financeDecisionSchema.parse(input);

    const status =
      action === "APPROVE" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED;

    await prisma.$transaction(async (tx) => {
      const leave = await tx.leaveRequest.findUnique({ where: { id: leaveId } });
      if (!leave) throw new Error("Leave request not found");
      assertNotSelfApproval(leave.employeeId, auth.userId);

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
    await requireActionAccess("finance");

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
    await requireActionAccess("finance");

  let processed = 0;
  for (const id of leaveIds) {
    const res = await submitFinanceLeaveDecision(id, input);
    if (!res.success) return { success: false, error: res.error };
    processed += 1;
  }
  return { success: true, data: { processed } };
}
