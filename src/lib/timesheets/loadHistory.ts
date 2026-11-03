import { getTimesheetStartDate } from "../settings";
import { readTimesheetHistory } from "./historyRepository";
import { buildTimesheetHistory } from "./historyService";

/** Internal service; callers must authorize access to the employee first. */
export async function loadTimesheetHistory(employeeId: string, now = new Date()) {
    const timesheetStartDate = await getTimesheetStartDate();
    const { employee, timesheets, holidays, leaves } = await readTimesheetHistory(employeeId);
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
