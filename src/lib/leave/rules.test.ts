import assert from "node:assert/strict";
import test from "node:test";
import { coverageForDate, leaveFormSchema, requestDays, type LeaveCalendar, type LeaveFormValues } from "./rules";
import { calculateDayHours } from "../timesheets/calendar";

const calendar: LeaveCalendar = { weekendDays: ["saturday", "sunday"], holidays: ["2026-11-04"], joiningDate: "2026-01-01", exitDate: null, workingHoursPerDay: 8 };
const request: LeaveFormValues = { requestType: "TIME_OFF", leaveTypeId: "casual", duration: "HALF_DAY", fromDate: "2026-11-02", toDate: "2026-11-02", reason: "" };
const day = { isOutOfEmployment: false, isWeekend: false, isHoliday: false, isLeave: true, workingHoursPerDay: 8 };

test("half day counts 0.5 and only permits one valid working date", () => {
  assert.equal(requestDays(request, calendar), 0.5);
  assert.equal(leaveFormSchema.safeParse({ ...request, toDate: "2026-11-03" }).success, false);
  assert.equal(leaveFormSchema.safeParse({ ...request, fromDate: "2026-02-30" }).success, false);
  assert.equal(requestDays({ ...request, fromDate: "2026-11-04", toDate: "2026-11-04" }, calendar), 0);
  assert.equal(requestDays({ ...request, fromDate: "2026-11-07", toDate: "2026-11-07" }, calendar), 0);
});

test("full day duration follows country weekends and holidays", () => {
  assert.equal(requestDays({ ...request, duration: "FULL_DAY", toDate: "2026-11-08" }, calendar), 4);
  assert.equal(requestDays({ ...request, fromDate: "2026-11-06", toDate: "2026-11-06" }, { ...calendar, weekendDays: ["friday", "saturday"] }), 0);
});

test("Week Off books scheduled calendar rest days without a leave type", () => {
  const rest: LeaveFormValues = { ...request, requestType: "WEEK_OFF", leaveTypeId: "", duration: "FULL_DAY", fromDate: "2026-11-07", toDate: "2026-11-08" };
  assert.equal(requestDays(rest, calendar), 2);
  assert.equal(leaveFormSchema.safeParse({ ...rest, duration: "HALF_DAY" }).success, false);
});

test("half-day coverage survives storage as a single-date decimal request", () => {
  const coverage = coverageForDate(new Date(2026, 10, 2), [{ fromDate: new Date(2026, 10, 2), toDate: new Date(2026, 10, 2), totalDays: 0.5, leaveType: { code: "CL" } }]);
  const calculated = calculateDayHours({ ...day, ...coverage, entryHours: 4 });
  assert.equal(calculated.expectedHours, 4);
  assert.equal(calculated.workCapacity, 4);
  assert.equal(calculated.leaveHours, 4);
  assert.equal(calculated.loggedHours, 8);
  assert.equal(calculateDayHours({ ...day, ...coverage }).loggedHours, 4);
});

test("rest days have no expected work and no automatic leave credit", () => {
  const coverage = coverageForDate(new Date(2026, 10, 2), [{ fromDate: new Date(2026, 10, 2), toDate: new Date(2026, 10, 2), totalDays: 1, leaveType: { code: "WEEK_OFF_country" } }]);
  const calculated = calculateDayHours({ ...day, ...coverage });
  assert.equal(calculated.expectedHours, 0);
  assert.equal(calculated.loggedHours, 0);
  assert.equal(calculated.workCapacity, 0);
});

test("leave does not double-credit holidays or weekends and respects policy hours", () => {
  assert.equal(calculateDayHours({ ...day, leaveFraction: 0.5, workingHoursPerDay: 6, entryHours: 3 }).loggedHours, 6);
  assert.equal(calculateDayHours({ ...day, leaveFraction: 0.5, isHoliday: true }).loggedHours, 8);
  assert.equal(calculateDayHours({ ...day, leaveFraction: 1, isWeekend: true }).loggedHours, 0);
  assert.equal(calculateDayHours({ ...day, leaveFraction: 1, isWeekend: true }).workCapacity, 8);
  assert.equal(calculateDayHours({ ...day, leaveFraction: 0.5, isOutOfEmployment: true }).loggedHours, 0);
});

test("day counts use the singular for one day or less (DF_0022)", async () => {
  const { formatDayCount } = await import("./rules");
  assert.equal(formatDayCount(1), "1 day");
  assert.equal(formatDayCount(0.5), "0.5 day");
  assert.equal(formatDayCount(1.5), "1.5 days");
  assert.equal(formatDayCount(3), "3 days");
});
