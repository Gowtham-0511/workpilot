import { getTimesheetStartDate } from "../settings";
import { readTimesheetHistory, readTimesheetWeekStatuses } from "./historyRepository";
import { buildTimesheetHistory, countOverdueTimesheets } from "./historyService";

/** Internal service; callers must authorize access to the employee first. */
export async function loadTimesheetHistory(employeeId: string, now = new Date()) {
    const [timesheetStartDate, { employee, timesheets, holidays, leaves }] = await Promise.all([
      getTimesheetStartDate(),
      readTimesheetHistory(employeeId),
    ]);
    const policy = employee.country.policies[0];
    const saved = timesheets.map((t) => ({
      id: t.id,
      weekStart: t.weekStart.toISOString(),
      weekEnd: t.weekEnd.toISOString(),
      expectedHours: Number(t.expectedHours),
      submittedHours: Number(t.submittedHours),
      coveredHours: t.days.reduce((sum, day) => sum + (day.isHoliday || day.isLeave ? Math.max(0, Number(day.loggedHours) - day.entries.reduce((sum, entry) => sum + Number(entry.hours), 0)) : 0), 0),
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

interface EmploymentWindow {
  joiningDate: Date;
  exitDate: Date | null;
}

/**
 * Same overdue count as `countOverdueTimesheets(loadTimesheetHistory(...))`,
 * reusing the same week-building rules, but reading only week dates and status.
 * A week's overdue status never depends on holidays, leave or hours, so those
 * inputs are intentionally empty here. Callers must authorize access first.
 */
export async function loadOverdueTimesheetCount(employeeId: string, employment: EmploymentWindow, now = new Date()) {
  const [startDate, weeks] = await Promise.all([
    getTimesheetStartDate(),
    readTimesheetWeekStatuses(employeeId),
  ]);
  const saved = weeks.map((week) => ({
    id: week.id,
    weekStart: week.weekStart.toISOString(),
    weekEnd: week.weekEnd.toISOString(),
    expectedHours: 0,
    submittedHours: 0,
    coveredHours: 0,
    status: week.status,
    submittedAt: null,
  }));
  return countOverdueTimesheets(buildTimesheetHistory(saved, {
    joiningDate: employment.joiningDate,
    exitDate: employment.exitDate,
    startDate,
    workingHoursPerDay: 0,
    weekendDays: [],
    holidays: [],
    leaves: [],
  }, now));
}
