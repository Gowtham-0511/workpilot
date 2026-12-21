import { prisma } from "../prisma";
import { formatDayCount, leaveDescription } from "../leave/rules";

export interface ApprovalHistoryItem {
  id: string;
  type: string;
  action: "APPROVE" | "REJECT";
  decidedAt: Date;
  employeeName: string | null;
  title: string;
  period: string | null;
  summary: string | null;
  comment: string | null;
}

interface HistoryLog {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  newValue: unknown;
  createdAt: Date;
}

type Detail = Pick<ApprovalHistoryItem, "employeeName" | "title" | "period" | "summary">;

const shortDate = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const fullName = (person: { firstName: string; lastName: string }) => `${person.firstName} ${person.lastName}`.trim();

function commentOf(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("comment" in value)) return null;
  const comment = (value as { comment: unknown }).comment;
  return typeof comment === "string" && comment.trim() ? comment.trim() : null;
}

function idsOf(logs: HistoryLog[], entity: string) {
  return [...new Set(logs.filter((log) => log.entity === entity).map((log) => log.entityId))];
}

async function leaveDetails(ids: string[]): Promise<Map<string, Detail>> {
  if (ids.length === 0) return new Map();
  const leaves = await prisma.leaveRequest.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, fromDate: true, toDate: true, totalDays: true, reason: true,
      employee: { select: { firstName: true, lastName: true } },
      leaveType: { select: { name: true, code: true } },
    },
  });
  return new Map(leaves.map((leave) => {
    const days = Number(leave.totalDays);
    const sameDay = shortDate(leave.fromDate) === shortDate(leave.toDate);
    return [leave.id, {
      employeeName: fullName(leave.employee),
      title: leaveDescription(leave.leaveType.name, leave.leaveType.code, days),
      period: `${sameDay ? shortDate(leave.fromDate) : `${shortDate(leave.fromDate)} – ${shortDate(leave.toDate)}`} · ${formatDayCount(days)}`,
      summary: leave.reason?.trim() || null,
    }];
  }));
}

async function timesheetDetails(ids: string[]): Promise<Map<string, Detail>> {
  if (ids.length === 0) return new Map();
  const headers = await prisma.timesheetHeader.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, weekStart: true, weekEnd: true, submittedHours: true, status: true,
      employee: { select: { firstName: true, lastName: true } },
    },
  });
  return new Map(headers.map((header) => [header.id, {
    employeeName: fullName(header.employee),
    title: "Weekly timesheet",
    period: `${shortDate(header.weekStart)} – ${shortDate(header.weekEnd)}`,
    summary: `${Number(header.submittedHours)} hours submitted · now ${header.status.toLowerCase().replace(/_/g, " ")}`,
  }]));
}

async function expenseDetails(ids: string[]): Promise<Map<string, Detail>> {
  if (ids.length === 0) return new Map();
  const expenses = await prisma.expense.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, expenseDate: true, expenseType: true, amount: true, description: true,
      employee: { select: { firstName: true, lastName: true } },
      project: { select: { name: true } },
      currency: { select: { code: true } },
    },
  });
  return new Map(expenses.map((expense) => [expense.id, {
    employeeName: fullName(expense.employee),
    title: `${expense.expenseType} expense · ${expense.currency.code} ${Number(expense.amount).toFixed(2)}`,
    period: shortDate(expense.expenseDate),
    summary: [expense.project?.name, expense.description?.trim()].filter(Boolean).join(" · ") || null,
  }]));
}

/**
 * Approvals and rejections the user decided, newest first, with enough detail
 * (who, what, when, how long) to recognise each one without opening it.
 */
export async function loadApprovalHistory(userId: string, limit = 200): Promise<ApprovalHistoryItem[]> {
  const logs: HistoryLog[] = await prisma.auditLog.findMany({
    where: { userId, action: { in: ["APPROVE", "REJECT"] } },
    select: { id: true, entity: true, entityId: true, action: true, newValue: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const [leaves, timesheets, expenses] = await Promise.all([
    leaveDetails(idsOf(logs, "Leave")),
    timesheetDetails(idsOf(logs, "Timesheet")),
    expenseDetails(idsOf(logs, "Expense")),
  ]);
  const byEntity: Record<string, Map<string, Detail>> = { Leave: leaves, Timesheet: timesheets, Expense: expenses };
  return logs.map((log) => {
    const detail = byEntity[log.entity]?.get(log.entityId);
    return {
      id: log.id,
      type: log.entity,
      action: log.action === "APPROVE" ? "APPROVE" : "REJECT",
      decidedAt: log.createdAt,
      employeeName: detail?.employeeName ?? null,
      title: detail?.title ?? log.entity,
      period: detail?.period ?? null,
      summary: detail?.summary ?? null,
      comment: commentOf(log.newValue),
    };
  });
}
