const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * Formats a date as a YYYY-MM-DD calendar key in UTC.
 * Timesheet dates are stored as UTC midnight, so keys must be read in UTC to stay
 * identical on every server regardless of its local time zone.
 */
export function formatDateKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Returns a new date shifted by whole UTC calendar days. */
export function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_IN_MILLISECONDS);
}

/** Lower-case English weekday name of the date's UTC calendar day, e.g. "monday". */
export function utcWeekdayName(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toLowerCase();
}

/**
 * Monday 00:00 UTC to Sunday 23:59:59.999 UTC of the week containing the date's
 * UTC calendar day. Computed in UTC so the same week always gets the same
 * weekStart, whatever time zone the server runs in.
 */
export function getWeekBoundaries(date: Date) {
  const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = dayStart.getUTCDay();
  const weekStart = addUtcDays(dayStart, weekday === 0 ? -6 : 1 - weekday);
  const weekEnd = new Date(addUtcDays(weekStart, 7).getTime() - 1);
  return { weekStart, weekEnd };
}

export function calculateDayHours(input: {
  isOutOfEmployment: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  isLeave: boolean;
  workingHoursPerDay: number;
  entryHours?: number;
  leaveFraction?: number;
  isRestDay?: boolean;
}) {
  const { isOutOfEmployment, isWeekend, isHoliday, isLeave, workingHoursPerDay, entryHours = 0 } = input;
  const leaveFraction = isWeekend || isHoliday ? 0 : input.leaveFraction ?? (isLeave ? 1 : 0);
  const leaveHours = !isOutOfEmployment && !isWeekend && !isHoliday && !input.isRestDay ? workingHoursPerDay * leaveFraction : 0;
  return {
    expectedHours: isOutOfEmployment || isWeekend || isHoliday || input.isRestDay ? 0 : workingHoursPerDay * (1 - leaveFraction),
    loggedHours: isOutOfEmployment || input.isRestDay ? 0 : entryHours + (isHoliday && !isWeekend && entryHours === 0 ? workingHoursPerDay : leaveHours),
    leaveHours,
    workCapacity: isOutOfEmployment || input.isRestDay ? 0 : workingHoursPerDay * (1 - leaveFraction),
  };
}

/**
 * The calendar day a week ends on, for display. `weekEnd` is stored as the last
 * millisecond of the day on the server, which is already the next day in time
 * zones ahead of it; stepping back to midday shows the right date.
 */
export function weekEndDay(weekEnd: Date | string): Date {
  return new Date(new Date(weekEnd).getTime() - 12 * 60 * 60 * 1000);
}

/**
 * Work hours still needed before a week can be submitted. Checked day by day,
 * as submission does, so leave credit or extra hours on another day cannot hide
 * an unfinished working day.
 */
export function missingWorkHours(expectedByDay: readonly number[], workedByDay: readonly number[]): number {
  return expectedByDay.reduce((sum, expected, index) => sum + Math.max(0, expected - (workedByDay[index] ?? 0)), 0);
}
