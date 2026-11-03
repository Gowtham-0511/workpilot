import assert from "node:assert/strict";
import test from "node:test";
import { analyzeDeliveryReport, csvCell, entryStage } from "./analytics";
import type { DeliveryReport, ReportEntry } from "./types";

const entry: ReportEntry = { id: "e1", employeeId: "u1", employeeName: "Test employee", projectId: "p1", project: "Project", activity: "Delivery", hours: 8, date: "2026-10-20T00:00:00Z", billingType: "BILLABLE", status: "PENDING", timesheetStatus: "DRAFT" };
const report: DeliveryReport = {
  generatedAt: "2026-11-02T12:00:00Z", projects: [{ id: "p1", name: "Project" }, { id: "p2", name: "Other project" }],
  allocationsReport: [{ id: "a1", employeeId: "u1", employeeName: "Test employee", projectId: "p1", project: "Project", role: "Engineer", allocationPercentage: 50, startDate: "2026-09-01T00:00:00Z", endDate: "2026-11-15T00:00:00Z" }],
  weeklyTimesheetSummary: [entry, { ...entry, id: "e2", hours: 4, status: "APPROVED", timesheetStatus: "SUBMITTED" }, { ...entry, id: "e3", hours: 2, billingType: "NON_BILLABLE", timesheetStatus: "SUBMITTED" }, { ...entry, id: "e4", hours: 6, projectId: "p2", date: "2026-09-01T00:00:00Z" }],
};

test("reports reconcile totals, billing, approvals and weekly buckets", () => {
  const result = analyzeDeliveryReport(report, "30", "");
  assert.equal(result.total, 14);
  assert.equal(result.billable, 12);
  assert.equal(result.approvedBillable, 4);
  assert.equal(result.stages.find((s) => s.label === "Awaiting approval")?.hours, 2);
  assert.equal(result.stages.reduce((sum, s) => sum + s.hours, 0), result.total);
  assert.equal(result.weeks.reduce((sum, w) => sum + w.billable + w.nonBillable, 0), result.total);
  assert.equal(result.teamSize, 1);
  assert.equal(result.expiring.length, 1);
});

test("project and period filters apply to hours, while staffing remains current", () => {
  const result = analyzeDeliveryReport(report, "month", "p1");
  assert.equal(result.total, 0);
  assert.equal(result.teamSize, 1);
  assert.equal(result.projects.length, 1);
  assert.equal(analyzeDeliveryReport(report, "all", "p2").total, 6);
});

test("expired and future allocations are not included in current staffing", () => {
  const data = { ...report, allocationsReport: [
    { ...report.allocationsReport[0], endDate: "2026-11-01T00:00:00Z" },
    { ...report.allocationsReport[0], startDate: "2026-11-03T00:00:00Z" },
  ] };
  assert.equal(analyzeDeliveryReport(data, "all", "").teamSize, 0);
});

test("drafts and returned sheets do not masquerade as pending or approved entries", () => {
  assert.equal(entryStage(entry), "Draft");
  assert.equal(entryStage({ ...entry, timesheetStatus: "RETURNED", status: "APPROVED" }), "Needs correction");
  assert.equal(entryStage({ ...entry, timesheetStatus: "SUBMITTED", status: "REJECTED" }), "Needs correction");
});

test("CSV safely preserves delimiters, quotes and formula-like values", () => {
  assert.equal(csvCell('Name, "Team"'), '"Name, ""Team"""');
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  assert.equal(csvCell(8.5), '"8.5"');
});
