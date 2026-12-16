import { getTimesheetStartDate } from "../settings";
import { readHistoryEmployee, readHistoryRecords } from "./historyRepository";
import { buildTimesheetHistory, historyWindowStart } from "./historyService";

/** Internal service; callers must authorize access to the employee first. */
export async function loadTimesheetHistory(employeeId: string, now = new Date()) {
    const [timesheetStartDate, employee] = await Promise.all([
      getTimesheetStartDate(),
      readHistoryEmployee(employeeId),
    ]);
    const from = historyWindowStart(employee.joiningDate, timesheetStartDate);
    const { timesheets, holidays, leaves } = await readHistoryRecords(employeeId, employee.countryId, from);
    const policy = employee.country.policies[0];
    const saved = timesheets.map((t) => ({
      id: t.id,
      weekStart: t.weekStart.toISOString(),
      weekEnd: t.weekEnd.toISOString(),
      expectedHours: Number(t.expectedHours),
      submittedHours: Number(t.submittedHours),
      // Only holiday and leave days are read; their hours beyond logged entries count as covered.
      coveredHours: t.days.reduce((sum, day) => sum + Math.max(0, Number(day.loggedHours) - day.entries.reduce((sum, entry) => sum + Number(entry.hours), 0)), 0),
      status: t.status,
      submittedAt: t.submittedAt?.toISOString() || null,
    }));
    return buildTimesheetHistory(saved, {
        joiningDate: employee.joiningDate,
        exitDate: employee.exitDate,
        startDate: timesheetStartDate,
        workingHoursPerDay: policy ? Number(policy.workingHoursPerDay) : 8,
        weekendDays: (policy?.weekendDays || "saturday,sunday").toLowerCase().split(",").map((day) => day.trim()),
        holidays: holidays.map((holiday) => holiday.holidayDate),
        leaves,
      }, now);
}
