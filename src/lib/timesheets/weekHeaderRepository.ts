import { Prisma, TimesheetStatus } from "../../generated/prisma";
import { prisma } from "../prisma";

/** Relations the weekly timesheet screen needs on a header. */
export const weekHeaderInclude = {
  days: {
    include: {
      entries: {
        include: {
          project: true,
          projectActivity: true,
          workLocation: true,
          shift: true,
          category: true,
        },
        where: { isActive: true },
      },
    },
    where: { isActive: true },
    orderBy: { workDate: "asc" },
  },
} satisfies Prisma.TimesheetHeaderInclude;

export type WeekHeader = Prisma.TimesheetHeaderGetPayload<{ include: typeof weekHeaderInclude }>;

export interface InitialTimesheetDay {
  workDate: Date;
  expectedHours: number;
  loggedHours: number;
  isHoliday: boolean;
  isLeave: boolean;
  holidayName: string | null;
}

/**
 * Headers written before week boundaries were computed in UTC carry the server's
 * local midnight (for example Sunday 18:30 UTC from an IST machine). Matching a
 * window around Monday 00:00 UTC keeps those rows attached to their week.
 */
const LEGACY_TIME_ZONE_WINDOW_MILLISECONDS = 14 * 60 * 60 * 1000;

/** Finds the header for the week, including a soft-deleted or legacy-time-zone row. */
async function findWeekHeaderRow(employeeId: string, weekStart: Date) {
  return prisma.timesheetHeader.findFirst({
    where: {
      employeeId,
      weekStart: {
        gte: new Date(weekStart.getTime() - LEGACY_TIME_ZONE_WINDOW_MILLISECONDS),
        lte: new Date(weekStart.getTime() + LEGACY_TIME_ZONE_WINDOW_MILLISECONDS),
      },
    },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    select: { id: true, isActive: true },
  });
}

/**
 * Restores a soft-deleted header as a fresh draft. Its old days are replaced so
 * the week is rebuilt from the current calendar instead of stale data.
 */
async function reactivateWeekHeader(headerId: string, expectedHours: number, days: InitialTimesheetDay[]) {
  return prisma.$transaction(async (transaction) => {
    await transaction.timesheetDay.updateMany({
      where: { timesheetId: headerId, isActive: true },
      data: { isActive: false },
    });
    return transaction.timesheetHeader.update({
      where: { id: headerId },
      data: {
        isActive: true,
        status: TimesheetStatus.DRAFT,
        expectedHours,
        submittedHours: 0,
        days: { create: days },
      },
      include: weekHeaderInclude,
    });
  });
}

/**
 * Returns the employee's header for the week, creating it when none exists.
 * A soft-deleted header is reactivated rather than duplicated, and a concurrent
 * render of the same week (a prefetch racing a navigation) that wins the insert
 * is reused instead of surfacing P2002.
 */
export async function findOrCreateWeekHeader(input: {
  employeeId: string;
  weekStart: Date;
  weekEnd: Date;
  buildInitialDays: () => InitialTimesheetDay[];
}): Promise<WeekHeader> {
  const { employeeId, weekStart, weekEnd, buildInitialDays } = input;
  const existing = await findWeekHeaderRow(employeeId, weekStart);

  if (existing?.isActive) {
    return prisma.timesheetHeader.findUniqueOrThrow({ where: { id: existing.id }, include: weekHeaderInclude });
  }

  const days = buildInitialDays();
  const expectedHours = days.reduce((sum, day) => sum + day.expectedHours, 0);

  if (existing) {
    return reactivateWeekHeader(existing.id, expectedHours, days);
  }

  try {
    return await prisma.timesheetHeader.create({
      data: {
        employeeId,
        weekStart,
        weekEnd,
        expectedHours,
        submittedHours: 0,
        status: TimesheetStatus.DRAFT,
        days: { create: days },
      },
      include: weekHeaderInclude,
    });
  } catch (error) {
    // Another request created this week between our lookup and insert: use its row.
    if (!isUniqueConstraintViolation(error)) throw error;
    return prisma.timesheetHeader.findUniqueOrThrow({
      where: { employeeId_weekStart: { employeeId, weekStart } },
      include: weekHeaderInclude,
    });
  }
}

function isUniqueConstraintViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export interface TimesheetDayCorrection {
  id: string;
  isHoliday: boolean;
  isLeave: boolean;
  holidayName: string | null;
  expectedHours: number;
  loggedHours: number;
}

/** Applies all day corrections and the header total in one transaction (one round trip batch). */
export async function saveWeekCorrections(
  headerId: string,
  corrections: TimesheetDayCorrection[],
  headerExpectedHours: number | null
) {
  const operations: Prisma.PrismaPromise<unknown>[] = corrections.map(({ id, ...data }) =>
    prisma.timesheetDay.update({ where: { id }, data })
  );
  if (headerExpectedHours !== null) {
    operations.push(
      prisma.timesheetHeader.update({ where: { id: headerId }, data: { expectedHours: headerExpectedHours } })
    );
  }
  if (operations.length > 0) await prisma.$transaction(operations);
}
