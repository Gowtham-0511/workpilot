export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getWeekBoundaries(date: Date) {
  const weekStart = new Date(date);
  weekStart.setDate(weekStart.getDate() + (weekStart.getDay() === 0 ? -6 : 1 - weekStart.getDay()));
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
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
