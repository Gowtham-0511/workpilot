import { prisma } from "../prisma";
import { LeaveStatus } from "../../generated/prisma";

export function readHistoryEmployee(employeeId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: employeeId },
    select: {
      countryId: true,
      joiningDate: true,
      exitDate: true,
      country: { select: { policies: { where: { isActive: true }, select: { workingHoursPerDay: true, weekendDays: true } } } },
    },
  });
}

/**
 * Records the history view needs from `from` onwards: the history never shows
 * weeks before the employee's first eligible week, so older rows are skipped.
 * Days are limited to holiday and leave days, the only ones whose entries feed
 * the covered-hours figure.
 */
export async function readHistoryRecords(employeeId: string, countryId: string, from: Date) {
  const [timesheets, holidays, leaves] = await Promise.all([
    prisma.timesheetHeader.findMany({
      where: { employeeId, isActive: true, weekStart: { gte: from } },
      orderBy: { weekStart: "desc" },
      select: {
        id: true,
        weekStart: true,
        weekEnd: true,
        expectedHours: true,
        submittedHours: true,
        status: true,
        submittedAt: true,
        days: {
          where: { isActive: true, OR: [{ isHoliday: true }, { isLeave: true }] },
          select: { loggedHours: true, entries: { where: { isActive: true }, select: { hours: true } } },
        },
      },
    }),
    prisma.holidayCalendar.findMany({
      where: { countryId, isActive: true, holidayDate: { gte: from } },
      select: { holidayDate: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId, isActive: true, status: { in: [LeaveStatus.APPROVED, LeaveStatus.PENDING] }, toDate: { gte: from } },
      select: { fromDate: true, toDate: true, totalDays: true, leaveType: { select: { code: true } } },
    }),
  ]);
  return { timesheets, holidays, leaves };
}

/**
 * Week dates and status from `from` onwards: enough to decide which weeks are
 * overdue, without loading any days or entries.
 */
export function readTimesheetWeekStatuses(employeeId: string, from: Date) {
  return prisma.timesheetHeader.findMany({
    where: { employeeId, isActive: true, weekStart: { gte: from } },
    orderBy: { weekStart: "desc" },
    select: { id: true, weekStart: true, weekEnd: true, status: true },
  });
}
