export type WeekStartName =
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

const WEEK_START_DAY_INDEX: Record<WeekStartName, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getWeekBoundaries(date: Date, weekStartDay: WeekStartName = "MONDAY") {
  const startIdx = WEEK_START_DAY_INDEX[weekStartDay] ?? 1;
  const weekStart = new Date(date);
  const diff = (weekStart.getDay() - startIdx + 7) % 7;
  weekStart.setDate(weekStart.getDate() - diff);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  return { weekStart, weekEnd };
}

export const MAX_HOURS_PER_DAY = 24;

export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

export function hasMetExpectedHours(actualHours: number, expectedHours: number): boolean {
  if (!Number.isFinite(actualHours) || !Number.isFinite(expectedHours)) return false;
  return roundHours(actualHours) >= roundHours(expectedHours);
}

/**
 * Converts Prisma, Zod, or unexpected runtime errors from timesheet actions
 * into safe, user-friendly messages without exposing internal stack traces.
 */
export function formatTimesheetActionError(error: unknown, fallback: string): string {
  if (!error) return fallback;

  if (typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string") {
    const code = (error as { code: string }).code;
    if (code === "P2025") {
      return "A required timesheet, project, or approval record could not be found. Please refresh and try again.";
    }
    if (code === "P2034") {
      return "Your timesheet was updating in the background. Please try submitting again.";
    }
    if (code === "P2002") {
      return "A conflicting submission record already exists. Please refresh the page and check your timesheet status.";
    }
    if (code.startsWith("P2")) {
      return fallback;
    }
  }

  if (
    typeof error === "object" &&
    "issues" in error &&
    Array.isArray((error as { issues?: unknown[] }).issues)
  ) {
    const messages = (error as { issues: { message?: unknown }[] }).issues
      .map((i) => (typeof i?.message === "string" ? i.message : ""))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(", ");
    }
  }

  if (error instanceof Error) {
    const msg = error.message?.trim();
    if (!msg) return fallback;
    // Strip raw Prisma invocation errors if they bubble up without a P2xxx code
    if (
      msg.includes("Invalid `prisma.") ||
      msg.includes("PrismaClient") ||
      msg.includes("\n    at ")
    ) {
      return fallback;
    }
    return msg;
  }

  return fallback;
}

export function sanitizeHoursInput(value: unknown): number {
  const num = typeof value === "number" ? value : typeof value === "string" ? parseFloat(value) : NaN;
  if (!Number.isFinite(num) || num <= 0) return 0;
  // Cap absurdly large UI entries so sums never hit Infinity or break Decimal(5,2),
  // while still letting validation reject values > 24h inline.
  return Math.min(999, roundHours(num));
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
  allowOvertime?: boolean;
}) {
  const {
    isOutOfEmployment,
    isWeekend,
    isHoliday,
    workingHoursPerDay,
    entryHours = 0,
    allowOvertime = false,
  } = input;
  const leaveFraction = isWeekend || isHoliday ? 0 : input.leaveFraction ?? (input.isLeave ? 1 : 0);
  const leaveHours = !isOutOfEmployment && !isWeekend && !isHoliday && !input.isRestDay ? workingHoursPerDay * leaveFraction : 0;
  const isFullLeaveDay = leaveFraction >= 1 && !isWeekend && !isHoliday;
  const workCapacity =
    isOutOfEmployment || input.isRestDay || isFullLeaveDay
      ? 0
      : allowOvertime
      ? Math.max(0, MAX_HOURS_PER_DAY - leaveHours)
      : workingHoursPerDay * (1 - leaveFraction);

  return {
    expectedHours: isOutOfEmployment || isWeekend || isHoliday || input.isRestDay ? 0 : workingHoursPerDay * (1 - leaveFraction),
    loggedHours: isOutOfEmployment || input.isRestDay ? 0 : entryHours + (isHoliday && !isWeekend && entryHours === 0 ? workingHoursPerDay : leaveHours),
    leaveHours,
    workCapacity,
  };
}

export function validateDayWorkHours(input: {
  entryHours: number;
  workingHoursPerDay: number;
  leaveHours?: number;
  allowOvertime?: boolean;
  isBlocked?: boolean;
}) {
  const {
    entryHours,
    workingHoursPerDay,
    leaveHours = 0,
    allowOvertime = false,
    isBlocked = false,
  } = input;

  if (!Number.isFinite(entryHours) || entryHours < 0) {
    return {
      valid: false,
      maxAllowed: 0,
      standardCapacity: Math.max(0, roundHours(workingHoursPerDay - leaveHours)),
      isOvertime: false,
      overtimeHours: 0,
      errorMessage: "Enter a valid non-negative number of hours.",
    };
  }

  const standardCapacity = Math.max(0, roundHours(workingHoursPerDay - leaveHours));
  const maxAllowed = isBlocked
    ? 0
    : allowOvertime
    ? Math.max(0, roundHours(MAX_HOURS_PER_DAY - leaveHours))
    : standardCapacity;

  const roundedEntry = roundHours(entryHours);
  if (roundedEntry > maxAllowed) {
    const errorMessage = isBlocked
      ? "Hours cannot be logged on a blocked, leave, or out-of-employment day."
      : allowOvertime
      ? `Exceeds ${maxAllowed}h max daily capacity${leaveHours > 0 ? ` (${MAX_HOURS_PER_DAY}h minus ${leaveHours}h time off)` : ""}.`
      : `Max ${maxAllowed}h/day${leaveHours > 0 ? " after time off" : " (overtime not allowed)"}.`;
    return {
      valid: false,
      maxAllowed,
      standardCapacity,
      isOvertime: false,
      overtimeHours: 0,
      errorMessage,
    };
  }

  const overtimeHours = allowOvertime && roundedEntry > standardCapacity
    ? roundHours(roundedEntry - standardCapacity)
    : 0;

  return {
    valid: true,
    maxAllowed,
    standardCapacity,
    isOvertime: overtimeHours > 0,
    overtimeHours,
    errorMessage: null,
  };
}

export interface WeeklyDayCheckInput {
  dateKey: string;
  workHours: number;
  workingHoursPerDay: number;
  expectedHours: number;
  loggedHours: number;
  leaveHours: number;
  workCapacity: number;
  allowOvertime: boolean;
}

export function validateWeeklySubmission(days: readonly WeeklyDayCheckInput[]) {
  let totalWorkHours = 0;
  let totalExpectedHours = 0;
  let totalLoggedHours = 0;

  for (const day of days) {
    const dayWork = roundHours(day.workHours);
    const validation = validateDayWorkHours({
      entryHours: dayWork,
      workingHoursPerDay: day.workingHoursPerDay,
      leaveHours: day.leaveHours,
      allowOvertime: day.allowOvertime,
      isBlocked: day.workCapacity === 0,
    });
    if (!validation.valid) {
      return {
        valid: false,
        totalWorkHours,
        totalExpectedHours,
        totalLoggedHours,
        error: `${day.dateKey}: ${validation.errorMessage}`,
      };
    }

    totalWorkHours = roundHours(totalWorkHours + dayWork);
    totalExpectedHours = roundHours(totalExpectedHours + day.expectedHours);
    totalLoggedHours = roundHours(totalLoggedHours + day.loggedHours);
  }

  if (!hasMetExpectedHours(totalWorkHours, totalExpectedHours)) {
    return {
      valid: false,
      totalWorkHours,
      totalExpectedHours,
      totalLoggedHours,
      error: `Weekly total (${totalWorkHours}h worked) is below the required ${totalExpectedHours}h for this week.`,
    };
  }

  return {
    valid: true,
    totalWorkHours,
    totalExpectedHours,
    totalLoggedHours,
    error: null,
  };
}
