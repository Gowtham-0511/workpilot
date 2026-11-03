import { coverageForDate, type LeaveCoverage } from "../leave/rules";
import { calculateDayHours, formatLocalDate, getWeekBoundaries } from "./calendar";

export interface HistoryItem {
  id: string;
  weekStart: string;
  weekEnd: string;
  expectedHours: number;
  submittedHours: number;
  coveredHours: number;
  status: string;
  submittedAt: string | null;
}

export interface HistoryCalendar {
  joiningDate: Date;
  exitDate: Date | null;
  startDate: Date | null;
  workingHoursPerDay: number;
  weekendDays: string[];
  holidays: Date[];
  leaves: LeaveCoverage[];
}

export function countOverdueTimesheets(history: readonly HistoryItem[]): number {
  return history.filter((item) => item.status === "OVERDUE").length;
}

/** Merge persisted history with eligible calendar weeks, without creating records. */
export function buildTimesheetHistory(saved: HistoryItem[], calendar: HistoryCalendar, now = new Date()): HistoryItem[] {
  const firstDay = formatLocalDate(new Date(Math.max(calendar.joiningDate.getTime(), calendar.startDate?.getTime() ?? 0)));
  const lastDay = formatLocalDate(calendar.exitDate && calendar.exitDate < now ? calendar.exitDate : now);
  if (firstDay > lastDay) return [];

  const first = getWeekBoundaries(new Date(Math.max(calendar.joiningDate.getTime(), calendar.startDate?.getTime() ?? 0))).weekStart;
  const last = getWeekBoundaries(calendar.exitDate && calendar.exitDate < now ? calendar.exitDate : now).weekStart;
  const existing = new Map(saved.map((item) => [formatLocalDate(new Date(item.weekStart)), item]));
  const holidays = new Set(calendar.holidays.map((date) => date.toISOString().split("T")[0]));

  const result: HistoryItem[] = [];

  for (const cursor = new Date(last); cursor >= first; cursor.setDate(cursor.getDate() - 7)) {
    const { weekStart, weekEnd } = getWeekBoundaries(cursor);
    const key = formatLocalDate(weekStart);
    const item = existing.get(key);
    if (item) {
      result.push({ ...item, status: item.status === "DRAFT" && weekEnd < now ? "OVERDUE" : item.status });
      continue;
    }
    let expectedHours = 0;
    let coveredHours = 0;
    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + offset);
      const day = formatLocalDate(date);
      const hours = calculateDayHours({
        isOutOfEmployment: day < firstDay || (calendar.exitDate !== null && day > formatLocalDate(calendar.exitDate)),
        isWeekend: calendar.weekendDays.includes(date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase()),
        isHoliday: holidays.has(day),
        isLeave: coverageForDate(date, calendar.leaves).leaveFraction > 0,
        ...coverageForDate(date, calendar.leaves),
        workingHoursPerDay: calendar.workingHoursPerDay,
      });
      expectedHours += hours.expectedHours;
      coveredHours += hours.loggedHours;
    }
    result.push({
      id: `missing:${key}`,
      weekStart: weekStart.toISOString(),
      weekEnd: weekEnd.toISOString(),
      expectedHours,
      submittedHours: coveredHours,
      coveredHours,
      status: weekEnd < now ? "OVERDUE" : "DRAFT",
      submittedAt: null,
    });
  }
  return result;
}
