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

const TIMESHEET_STATUS_VALUES = [
  "DRAFT",
  "SUBMITTED",
  "PARTIALLY_APPROVED",
  "APPROVED",
  "REJECTED",
  "RETURNED",
  "OVERDUE",
] as const;

const LEAVE_STATUS_VALUES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

const baseFilter = {
  employeeId: z.string().min(1).optional(),
  fromDate: z.string().min(1).optional(),
  toDate: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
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
