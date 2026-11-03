import { z } from "zod";
import { ApprovalStatus, TimesheetStatus } from "../../generated/prisma";

/**
 * Derive a header status from the approval statuses of all its entries.
 * Mirrors the manager engine's rule: all approved -> APPROVED,
 * else any rejected -> REJECTED, else PARTIALLY_APPROVED.
 */
export function computeTimesheetHeaderStatus(
  statuses: ApprovalStatus[]
): TimesheetStatus {
  if (
    statuses.length > 0 &&
    statuses.every((s) => s === ApprovalStatus.APPROVED)
  ) {
    return TimesheetStatus.APPROVED;
  }
  if (statuses.some((s) => s === ApprovalStatus.REJECTED)) {
    return TimesheetStatus.REJECTED;
  }
  return TimesheetStatus.PARTIALLY_APPROVED;
}

export function isFinanceRole(roleNames: string[]): boolean {
  return roleNames.some((name) => name.toLowerCase() === "finance");
}

export const financeDecisionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    comments: z.string().trim().min(1).optional(),
  })
  .refine((d) => d.action !== "REJECT" || !!d.comments, {
    message: "A reason is required when rejecting.",
    path: ["comments"],
  });

export function getWeekRange(dateInput?: Date | string) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const dayOfWeek = d.getDay();
  // Monday is day 1. Sunday is day 0.
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const weekStart = new Date(d);
  weekStart.setDate(d.getDate() + diffToMonday);
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Compute ISO week number
  const tempDate = new Date(Date.UTC(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()));
  const dayNum = tempDate.getUTCDay() || 7;
  tempDate.setUTCDate(tempDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tempDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tempDate.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);

  return {
    weekStart,
    weekEnd,
    startDateStr: formatDate(weekStart),
    endDateStr: formatDate(weekEnd),
    weekNumber: weekNo,
    formattedLabel: `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} (Week ${weekNo})`,
  };
}

const TIMESHEET_STATUS_VALUES = [
  "ALL",
  "DRAFT",
  "SUBMITTED",
  "PARTIALLY_APPROVED",
  "APPROVED",
  "REJECTED",
  "RETURNED",
  "OVERDUE",
] as const;

const LEAVE_STATUS_VALUES = [
  "ALL",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

const baseFilter = {
  employeeId: z.string().min(1).optional(),
  fromDate: z.string().min(1).optional(),
  toDate: z.string().min(1).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
};

export const financeTimesheetFilterSchema = z.object({
  status: z.enum(TIMESHEET_STATUS_VALUES).optional(),
  ...baseFilter,
});

export const financeLeaveFilterSchema = z.object({
  status: z.enum(LEAVE_STATUS_VALUES).optional(),
  ...baseFilter,
});

export type FinanceDecisionInput = z.infer<typeof financeDecisionSchema>;
export type FinanceTimesheetFilter = z.infer<typeof financeTimesheetFilterSchema>;
export type FinanceLeaveFilter = z.infer<typeof financeLeaveFilterSchema>;
