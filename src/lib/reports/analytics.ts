import type { DeliveryReport, ReportEntry } from "./types";

export type Period = "30" | "90" | "month" | "all";
export function reportingRange(period: Period, generatedAt: string) {
  const end = generatedAt.slice(0, 10);
  const start = new Date(`${end}T00:00:00Z`);
  if (period === "all") return { start: "", end };
  if (period === "month") start.setUTCDate(1);
  else start.setUTCDate(start.getUTCDate() - Number(period) + 1);
  return { start: start.toISOString().slice(0, 10), end };
}

export function entryStage(entry: ReportEntry) {
  if (entry.timesheetStatus === "DRAFT" || entry.timesheetStatus === "OVERDUE") return "Draft";
  if (entry.timesheetStatus === "RETURNED" || entry.status === "REJECTED") return "Needs correction";
  if (entry.status === "APPROVED") return "Approved";
  return "Awaiting approval";
}

export function analyzeDeliveryReport(data: DeliveryReport, period: Period, projectId: string) {
  const range = reportingRange(period, data.generatedAt);
  const entries = data.weeklyTimesheetSummary.filter((e) =>
    (!projectId || e.projectId === projectId) && e.date.slice(0, 10) >= range.start && e.date.slice(0, 10) <= range.end);
  const allocations = data.allocationsReport.filter((a) => (!projectId || a.projectId === projectId)
    && a.startDate.slice(0, 10) <= range.end && (!a.endDate || a.endDate.slice(0, 10) >= range.end));
  const total = entries.reduce((sum, e) => sum + e.hours, 0);
  const billable = entries.reduce((sum, e) => sum + (e.billingType === "BILLABLE" ? e.hours : 0), 0);
  const approvedBillable = entries.reduce((sum, e) => sum + (e.billingType === "BILLABLE" && entryStage(e) === "Approved" ? e.hours : 0), 0);
  const stages = ["Approved", "Awaiting approval", "Needs correction", "Draft"].map((label) => {
    const matching = entries.filter((entry) => entryStage(entry) === label);
    return { label, hours: matching.reduce((sum, e) => sum + e.hours, 0), count: matching.length };
  });
  const projects = data.projects.filter((p) => !projectId || p.id === projectId).map((p) => {
    const logs = entries.filter((e) => e.projectId === p.id);
    return { ...p, hours: logs.reduce((sum, e) => sum + e.hours, 0),
      billable: logs.reduce((sum, e) => sum + (e.billingType === "BILLABLE" ? e.hours : 0), 0),
      pending: logs.reduce((sum, e) => sum + (entryStage(e) === "Awaiting approval" ? e.hours : 0), 0),
      members: new Set(allocations.filter((a) => a.projectId === p.id).map((a) => a.employeeId)).size };
  }).sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name));
  const weekKey = (day: string) => {
    const date = new Date(`${day.slice(0, 10)}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    return date.toISOString().slice(0, 10);
  };
  // Keep the trend readable for all-time reports; totals still include the entire range.
  const last = new Date(`${weekKey(range.end)}T00:00:00Z`);
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const date = new Date(last);
    date.setUTCDate(date.getUTCDate() - (7 - index) * 7);
    const key = date.toISOString().slice(0, 10);
    const logs = entries.filter((e) => weekKey(e.date) === key);
    return { date: key, billable: logs.reduce((sum, e) => sum + (e.billingType === "BILLABLE" ? e.hours : 0), 0), nonBillable: logs.reduce((sum, e) => sum + (e.billingType !== "BILLABLE" ? e.hours : 0), 0) };
  }).filter((week) => !range.start || week.date >= weekKey(range.start));
  const expiringBefore = new Date(`${range.end}T00:00:00Z`);
  expiringBefore.setUTCDate(expiringBefore.getUTCDate() + 30);
  const expiring = allocations.filter((a) => a.endDate && a.endDate.slice(0, 10) <= expiringBefore.toISOString().slice(0, 10));
  return { range, entries, allocations, total, billable, approvedBillable, stages, projects, weeks, expiring,
    contributors: new Set(entries.map((e) => e.employeeId)).size,
    teamSize: new Set(allocations.map((a) => a.employeeId)).size };
}

export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
