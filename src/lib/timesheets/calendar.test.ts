import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDayHours,
  formatLocalDate,
  formatTimesheetActionError,
  getWeekBoundaries,
  hasMetExpectedHours,
  MAX_HOURS_PER_DAY,
  sanitizeHoursInput,
  validateDayWorkHours,
  validateWeeklySubmission,
} from "./calendar";

test("sanitizeHoursInput normalizes valid, negative, non-finite, and oversized inputs", () => {
  assert.equal(sanitizeHoursInput(8), 8);
  assert.equal(sanitizeHoursInput("9.5"), 9.5);
  assert.equal(sanitizeHoursInput(8.126), 8.13);
  assert.equal(sanitizeHoursInput(-3), 0);
  assert.equal(sanitizeHoursInput(NaN), 0);
  assert.equal(sanitizeHoursInput(Infinity), 0);
  assert.equal(sanitizeHoursInput("abc"), 0);
  assert.equal(sanitizeHoursInput(1500), 999);
});

test("calculateDayHours enforces standard capacity when allowOvertime is false and up to 24h when true", () => {
  const base = {
    isOutOfEmployment: false,
    isWeekend: false,
    isHoliday: false,
    isLeave: false,
    workingHoursPerDay: 8,
  };

  assert.equal(calculateDayHours({ ...base, entryHours: 8 }).workCapacity, 8);
  assert.equal(
    calculateDayHours({ ...base, entryHours: 10, allowOvertime: true }).workCapacity,
    MAX_HOURS_PER_DAY
  );
  assert.equal(
    calculateDayHours({ ...base, entryHours: 10, allowOvertime: true }).loggedHours,
    10
  );

  // Half-day leave (4h leave) allows 4h normally or up to 20h with overtime
  assert.equal(
    calculateDayHours({ ...base, isLeave: true, leaveFraction: 0.5, allowOvertime: false }).workCapacity,
    4
  );
  assert.equal(
    calculateDayHours({ ...base, isLeave: true, leaveFraction: 0.5, allowOvertime: true }).workCapacity,
    20
  );

  // Full-day leave always blocks project work capacity even with allowOvertime
  assert.equal(
    calculateDayHours({ ...base, isLeave: true, leaveFraction: 1, allowOvertime: true }).workCapacity,
    0
  );
});

test("validateDayWorkHours rejects >8h when overtime is disabled", () => {
  const ok = validateDayWorkHours({
    entryHours: 8,
    workingHoursPerDay: 8,
    allowOvertime: false,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.isOvertime, false);
  assert.equal(ok.errorMessage, null);

  const over = validateDayWorkHours({
    entryHours: 9,
    workingHoursPerDay: 8,
    allowOvertime: false,
  });
  assert.equal(over.valid, false);
  assert.equal(over.maxAllowed, 8);
  assert.match(over.errorMessage ?? "", /Max 8h\/day/);

  const halfDayOver = validateDayWorkHours({
    entryHours: 5,
    workingHoursPerDay: 8,
    leaveHours: 4,
    allowOvertime: false,
  });
  assert.equal(halfDayOver.valid, false);
  assert.equal(halfDayOver.maxAllowed, 4);
});

test("validateDayWorkHours allows >8h up to 24h when overtime is enabled and rejects >24h", () => {
  const ot = validateDayWorkHours({
    entryHours: 10.5,
    workingHoursPerDay: 8,
    allowOvertime: true,
  });
  assert.equal(ot.valid, true);
  assert.equal(ot.isOvertime, true);
  assert.equal(ot.overtimeHours, 2.5);
  assert.equal(ot.errorMessage, null);

  const over24 = validateDayWorkHours({
    entryHours: 25,
    workingHoursPerDay: 8,
    allowOvertime: true,
  });
  assert.equal(over24.valid, false);
  assert.equal(over24.maxAllowed, 24);
  assert.match(over24.errorMessage ?? "", /Exceeds 24h max daily capacity/);

  const blocked = validateDayWorkHours({
    entryHours: 1,
    workingHoursPerDay: 8,
    allowOvertime: true,
    isBlocked: true,
  });
  assert.equal(blocked.valid, false);
  assert.equal(blocked.maxAllowed, 0);

  const invalidNum = validateDayWorkHours({
    entryHours: Number.NaN,
    workingHoursPerDay: 8,
    allowOvertime: true,
  });
  assert.equal(invalidNum.valid, false);
});

test("hasMetExpectedHours avoids IEEE-754 floating-point false shortages", () => {
  assert.equal(hasMetExpectedHours(2.67 + 2.67 + 2.66, 8), true);
  assert.equal(hasMetExpectedHours(0.1 + 0.2 + 7.7, 8), true);
  assert.equal(hasMetExpectedHours(7.99, 8), false);
  assert.equal(hasMetExpectedHours(Number.NaN, 8), false);
});

test("formatTimesheetActionError returns user-friendly messages for Prisma, Zod, and domain errors", () => {
  assert.equal(
    formatTimesheetActionError({ code: "P2025" }, "Failed to submit timesheet"),
    "A required timesheet, project, or approval record could not be found. Please refresh and try again."
  );
  assert.equal(
    formatTimesheetActionError({ code: "P2034" }, "Failed to submit timesheet"),
    "Your timesheet was updating in the background. Please try submitting again."
  );
  assert.equal(
    formatTimesheetActionError(
      { issues: [{ message: "Location is required" }, { message: "Shift is required" }] },
      "Failed to save draft"
    ),
    "Location is required, Shift is required"
  );
  assert.equal(
    formatTimesheetActionError(
      new Error("Invalid `prisma.timesheetHeader.update()` invocation:\n    at foo"),
      "Failed to submit timesheet"
    ),
    "Failed to submit timesheet"
  );
  assert.equal(
    formatTimesheetActionError(
      new Error("A reporting manager or project approver must be assigned before submission."),
      "Failed to submit timesheet"
    ),
    "A reporting manager or project approver must be assigned before submission."
  );
});

test("getWeekBoundaries supports MONDAY and SUNDAY week starts cleanly", () => {
  // Wednesday Dec 9, 2026
  const wed = new Date(2026, 11, 9, 15, 30);
  const monBounds = getWeekBoundaries(wed, "MONDAY");
  assert.equal(formatLocalDate(monBounds.weekStart), "2026-12-07");
  assert.equal(formatLocalDate(monBounds.weekEnd), "2026-12-13");

  const sunBounds = getWeekBoundaries(wed, "SUNDAY");
  assert.equal(formatLocalDate(sunBounds.weekStart), "2026-12-06");
  assert.equal(formatLocalDate(sunBounds.weekEnd), "2026-12-12");
});

test("validateWeeklySubmission allows valid 40h weeks across distributions, decimals, and week-off days", () => {
  const makeWeek = (hoursPerDay: number[], allowOvertime = false, restDayIdx = -1) =>
    hoursPerDay.map((workHours, idx) => {
      const isWeekend = idx >= 5;
      const isRestDay = idx === restDayIdx;
      const calc = calculateDayHours({
        isOutOfEmployment: false,
        isWeekend,
        isHoliday: false,
        isLeave: isRestDay,
        isRestDay,
        workingHoursPerDay: 8,
        entryHours: workHours,
        allowOvertime,
      });
      return {
        dateKey: `2026-12-0${7 + idx}`,
        workHours,
        workingHoursPerDay: 8,
        expectedHours: calc.expectedHours,
        loggedHours: calc.loggedHours,
        leaveHours: calc.leaveHours,
        workCapacity: calc.workCapacity,
        allowOvertime,
      };
    });

  // Standard 5 x 8h = 40h
  assert.equal(validateWeeklySubmission(makeWeek([8, 8, 8, 8, 8, 0, 0])).valid, true);

  // 40h with weekend makeup (8x4 + 4 + 4 + 0) when overtime is disabled
  assert.equal(validateWeeklySubmission(makeWeek([8, 8, 8, 8, 4, 4, 0])).valid, true);

  // 40h across 4 days (10h x 4) when overtime is enabled
  assert.equal(validateWeeklySubmission(makeWeek([10, 10, 10, 10, 0, 0, 0], true)).valid, true);

  // Fractional split totaling 40h (floating-point precision safe)
  assert.equal(
    validateWeeklySubmission(makeWeek([2.67 + 2.67 + 2.66, 8, 8, 8, 8, 0, 0])).valid,
    true
  );

  // Week-off on Friday (expected = 32h) + 32h logged = valid, while logging on the week-off day is blocked
  assert.equal(validateWeeklySubmission(makeWeek([8, 8, 8, 8, 0, 0, 0], false, 4)).valid, true);
  assert.equal(validateWeeklySubmission(makeWeek([8, 8, 8, 8, 8, 0, 0], false, 4)).valid, false);

  // Under 40h (39.5h) is rejected with clear weekly message
  const under = validateWeeklySubmission(makeWeek([8, 8, 8, 8, 7.5, 0, 0]));
  assert.equal(under.valid, false);
  assert.match(under.error ?? "", /39\.5h worked.*40h/);
});
