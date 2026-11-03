import { readDeliveryReport } from "./repository";
import type { DeliveryReport } from "./types";
import { formatLocalDate } from "../timesheets/calendar";

export async function loadDeliveryReport(managerId: string): Promise<DeliveryReport & { billableHours: number; nonBillableHours: number }> {
  const { projects, allocations, entries } = await readDeliveryReport(managerId);
  return {
    projects,
    // Preserve totals exposed by the existing reports API.
    billableHours: entries.reduce((sum, entry) => sum + (entry.billingType === "BILLABLE" ? Number(entry.hours) : 0), 0),
    nonBillableHours: entries.reduce((sum, entry) => sum + (entry.billingType !== "BILLABLE" ? Number(entry.hours) : 0), 0),
    generatedAt: new Date().toISOString(),
    allocationsReport: allocations.map((a) => ({
      id: a.id, employeeId: a.employeeId,
      employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
      projectId: a.projectId!, project: a.project!.name,
      role: a.employee.designation?.name || "Employee",
      allocationPercentage: Number(a.allocationPercentage),
      startDate: formatLocalDate(a.startDate), endDate: a.endDate ? formatLocalDate(a.endDate) : null,
    })),
    weeklyTimesheetSummary: entries.map((e) => ({
      id: e.id, employeeId: e.day.timesheet.employeeId,
      employeeName: `${e.day.timesheet.employee.firstName} ${e.day.timesheet.employee.lastName}`,
      projectId: e.projectId, project: e.project.name,
      activity: e.projectActivity?.name || "Unspecified activity",
      hours: Number(e.hours), date: formatLocalDate(e.day.workDate),
      billingType: e.billingType, status: e.approvalStatus, timesheetStatus: e.day.timesheet.status,
    })),
  };
}
