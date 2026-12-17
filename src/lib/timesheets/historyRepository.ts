import { prisma } from "../prisma";
import { LeaveStatus } from "../../generated/prisma";

export async function readTimesheetHistory(employeeId: string) {
  const employee = await prisma.user.findUniqueOrThrow({
    where: { id: employeeId },
    include: { country: { include: { policies: { where: { isActive: true } } } } },
  });
  const [timesheets, holidays, leaves] = await Promise.all([
    prisma.timesheetHeader.findMany({
      where: { employeeId, isActive: true },
      orderBy: { weekStart: "desc" },
      include: { days: { where: { isActive: true }, select: { loggedHours: true, isHoliday: true, isLeave: true, entries: { where: { isActive: true }, select: { hours: true } } } } },
    }),
    prisma.holidayCalendar.findMany({
      where: { countryId: employee.countryId, isActive: true },
      select: { holidayDate: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId, isActive: true, status: { in: [LeaveStatus.APPROVED, LeaveStatus.PENDING] } },
      select: { fromDate: true, toDate: true, totalDays: true, leaveType: { select: { code: true } } },
    }),
  ]);
  return { employee, timesheets, holidays, leaves };
}

/**
 * Week dates and status only — enough to decide which weeks are overdue,
 * without loading every day and entry the employee has ever logged.
 */
export function readTimesheetWeekStatuses(employeeId: string) {
  return prisma.timesheetHeader.findMany({
    where: { employeeId, isActive: true },
    orderBy: { weekStart: "desc" },
    select: { id: true, weekStart: true, weekEnd: true, status: true },
  });
}
