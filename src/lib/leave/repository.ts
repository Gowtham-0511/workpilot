import { prisma } from "../prisma";
import { dateKey, isWeekOff, parseDate, WEEK_OFF_CODE_PREFIX, type LeaveCalendar, type LeaveFormValues } from "./rules";

export async function readLeaveCalendar(employeeId: string): Promise<LeaveCalendar> {
  const employee = await prisma.user.findUniqueOrThrow({ where: { id: employeeId }, include: { country: { include: { policies: { where: { isActive: true } } } } } });
  const policy = employee.country.policies[0];
  const holidays = await prisma.holidayCalendar.findMany({ where: { countryId: employee.countryId, isActive: true }, select: { holidayDate: true } });
  return { weekendDays: (policy?.weekendDays ?? "saturday,sunday").toLowerCase().split(",").map((day) => day.trim()), holidays: holidays.map((holiday) => holiday.holidayDate.toISOString().slice(0, 10)), joiningDate: dateKey(employee.joiningDate), exitDate: employee.exitDate ? dateKey(employee.exitDate) : null, workingHoursPerDay: Number(policy?.workingHoursPerDay ?? 8), allowOvertime: Boolean(policy?.allowOvertime) };
}

export async function createTimeOffRequest(employeeId: string, value: LeaveFormValues, totalDays: number, calendar: LeaveCalendar) {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.user.findUniqueOrThrow({ where: { id: employeeId }, select: { countryId: true } });
    const fromDate = parseDate(value.fromDate);
    const toDate = parseDate(value.toDate);
    const overlap = await tx.leaveRequest.findFirst({ where: { employeeId, isActive: true, status: { in: ["PENDING", "APPROVED"] }, fromDate: { lte: toDate }, toDate: { gte: fromDate } } });
    if (overlap) throw new Error("You already have a pending or approved request for these dates.");
    const lastDay = new Date(toDate);
    lastDay.setHours(23, 59, 59, 999);
    const days = await tx.timesheetDay.findMany({ where: { isActive: true, workDate: { gte: fromDate, lte: lastDay }, timesheet: { employeeId, isActive: true } }, include: { timesheet: { select: { status: true } }, entries: { where: { isActive: true }, select: { hours: true } } } });
    for (const day of days) {
      const key = dateKey(day.workDate);
      const weekend = calendar.weekendDays.includes(day.workDate.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase());
      if (value.requestType === "TIME_OFF" && (weekend || calendar.holidays.includes(key))) continue;
      if (!["DRAFT", "OVERDUE", "REJECTED", "RETURNED"].includes(day.timesheet.status)) throw new Error("A submitted timesheet covers these dates. Have it returned before requesting time off.");
      const capacity = value.duration === "HALF_DAY" ? calendar.workingHoursPerDay / 2 : 0;
      if (day.entries.reduce((sum, entry) => sum + Number(entry.hours), 0) > capacity) throw new Error(`Reduce logged work on ${key} to ${capacity} hours before requesting this time off.`);
    }
    let leaveTypeId = value.leaveTypeId;
    if (value.requestType === "WEEK_OFF") {
      const restType = await tx.leaveType.upsert({ where: { code: `${WEEK_OFF_CODE_PREFIX}${employee.countryId}` }, create: { code: `${WEEK_OFF_CODE_PREFIX}${employee.countryId}`, name: "Week Off", description: "Scheduled rest day; excluded from leave days taken.", countryId: employee.countryId, isPaid: true }, update: {}, select: { id: true, isActive: true } });
      if (!restType.isActive) throw new Error("Week Off requests are disabled for your country.");
      leaveTypeId = restType.id;
    } else {
      const leaveType = await tx.leaveType.findFirst({ where: { id: leaveTypeId, countryId: employee.countryId, isActive: true } });
      if (!leaveType || isWeekOff(leaveType.code)) throw new Error("Select an active leave type for your country.");
    }
    const request = await tx.leaveRequest.create({ data: { employeeId, leaveTypeId, fromDate, toDate, totalDays, reason: value.reason || null, status: "PENDING" } });
    await tx.auditLog.create({ data: { userId: employeeId, entity: "Leave", entityId: request.id, action: "CREATE", newValue: { requestType: value.requestType, duration: value.duration, fromDate: value.fromDate, toDate: value.toDate, totalDays } } });
    return request;
  }, { isolationLevel: "Serializable" });
}

export async function readActiveLeave(employeeId: string, fromDate: Date, toDate: Date) {
  return prisma.leaveRequest.findMany({ where: { employeeId, isActive: true, status: { in: ["PENDING", "APPROVED"] }, fromDate: { lte: toDate }, toDate: { gte: fromDate } }, include: { leaveType: { select: { code: true } } } });
}
