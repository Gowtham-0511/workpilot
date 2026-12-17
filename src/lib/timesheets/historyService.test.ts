import assert from "node:assert/strict";
import test from "node:test";
import { buildTimesheetHistory, countOverdueTimesheets, historyWindowStart, type HistoryCalendar, type HistoryItem } from "./historyService";
import { formatDateKey, getWeekBoundaries } from "./calendar";

const calendar: HistoryCalendar = {
  joiningDate: new Date(Date.UTC(2026, 8, 21)), exitDate: null, startDate: null,
  workingHoursPerDay: 8, weekendDays: ["saturday", "sunday"], holidays: [], leaves: [],
};
function saved(month: number, day: number, status: string): HistoryItem {
  const { weekStart, weekEnd } = getWeekBoundaries(new Date(Date.UTC(2026, month - 1, day)));
  return { id: `${month}-${day}`, weekStart: weekStart.toISOString(), weekEnd: weekEnd.toISOString(), expectedHours: 40, submittedHours: 40, coveredHours: 0, status, submittedAt: null };
}

test("fills October gaps, counts four overdue weeks, and preserves submitted history", () => {
  const result = buildTimesheetHistory([
    saved(9, 21, "SUBMITTED"), saved(9, 28, "APPROVED"),
    saved(10, 5, "DRAFT"), saved(10, 12, "DRAFT"), saved(11, 2, "DRAFT"),
  ], calendar, new Date(Date.UTC(2026, 10, 2, 12)));
  assert.equal(result.length, 7);
  assert.equal(result.filter((item) => item.status === "OVERDUE").length, 4);
  assert.equal(countOverdueTimesheets(result), 4);
  assert.deepEqual(result.slice(1, 3).map((item) => [formatDateKey(new Date(item.weekStart)), item.status, item.expectedHours]), [
    ["2026-10-26", "OVERDUE", 40], ["2026-10-19", "OVERDUE", 40],
  ]);
  assert.equal(result[0].status, "DRAFT");
  assert.equal(result[5].status, "APPROVED");
  assert.equal(result[6].status, "SUBMITTED");
});

test("dashboard excludes the current draft and submitted weeks from overdue attention", () => {
  const history = buildTimesheetHistory([
    saved(10, 19, "SUBMITTED"), saved(10, 26, "APPROVED"), saved(11, 2, "DRAFT"),
  ], { ...calendar, joiningDate: new Date(Date.UTC(2026, 9, 19)) }, new Date(Date.UTC(2026, 10, 2)));
  assert.equal(countOverdueTimesheets(history), 0);
  assert.equal(countOverdueTimesheets([]), 0);
});

test("respects partial go-live and exit weeks, holidays, and leave", () => {
  const result = buildTimesheetHistory([], {
    ...calendar, startDate: new Date(Date.UTC(2026, 9, 21)), exitDate: new Date(Date.UTC(2026, 9, 28)),
    holidays: [new Date("2026-10-22T00:00:00Z")],
    leaves: [{ fromDate: new Date(Date.UTC(2026, 9, 23)), toDate: new Date(Date.UTC(2026, 9, 23)) }],
  }, new Date(Date.UTC(2026, 10, 2)));
  assert.equal(result.length, 2);
  assert.equal(result[0].expectedHours, 24);
  assert.equal(result[1].expectedHours, 8);
  assert.equal(result[1].coveredHours, 16);
});

test("does not mark Sunday overdue before the week ends or show pre-joining weeks", () => {
  const now = new Date(Date.UTC(2026, 10, 1, 12));
  const result = buildTimesheetHistory([], { ...calendar, joiningDate: new Date(Date.UTC(2026, 9, 26)) }, now);
  assert.equal(result.length, 1);
  assert.equal(result[0].status, "DRAFT");
  assert.deepEqual(buildTimesheetHistory([], { ...calendar, joiningDate: new Date(Date.UTC(2026, 10, 3)) }, now), []);
});

test("an opened missing week replaces its placeholder without duplicate weeks", () => {
  const record = saved(10, 19, "SUBMITTED");
  const result = buildTimesheetHistory([record], calendar, new Date(Date.UTC(2026, 10, 2)));
  assert.equal(result.filter((item) => item.weekStart === record.weekStart).length, 1);
  assert.equal(result.find((item) => item.weekStart === record.weekStart)?.id, record.id);
});

test("overdue count does not depend on holidays, leave or hours (dashboard fast path)", () => {
  const savedWeeks = [saved(9, 21, "SUBMITTED"), saved(10, 5, "DRAFT"), saved(11, 2, "DRAFT")];
  const now = new Date(2026, 10, 2, 12);
  const full = buildTimesheetHistory(savedWeeks, {
    ...calendar,
    holidays: [new Date(Date.UTC(2026, 9, 14))],
    leaves: [{ fromDate: new Date(2026, 9, 19), toDate: new Date(2026, 9, 23), totalDays: 5 }],
  }, now);
  const statusOnly = buildTimesheetHistory(
    savedWeeks.map((week) => ({ ...week, expectedHours: 0, submittedHours: 0, coveredHours: 0 })),
    { ...calendar, workingHoursPerDay: 0, weekendDays: [], holidays: [], leaves: [] },
    now,
  );
  assert.equal(countOverdueTimesheets(statusOnly), countOverdueTimesheets(full));
  assert.deepEqual(statusOnly.map((item) => item.status), full.map((item) => item.status));
});

test("history window starts on the Monday of the later of joining date and timesheet start date", () => {
  // Joined Wednesday 2026-09-23, no start date: window opens Monday 2026-09-21.
  assert.equal(formatDateKey(historyWindowStart(new Date(Date.UTC(2026, 8, 23)), null)), "2026-09-21");
  // Start date after joining wins: Sunday 2026-10-11 belongs to the week of Monday 2026-10-05.
  assert.equal(formatDateKey(historyWindowStart(new Date(Date.UTC(2025, 0, 6)), new Date(Date.UTC(2026, 9, 11)))), "2026-10-05");
});

test("weeks saved before the window never appear, so skipping them in the query changes nothing", () => {
  const start = new Date(Date.UTC(2026, 9, 5));
  const withOld = buildTimesheetHistory([saved(9, 21, "APPROVED"), saved(10, 5, "SUBMITTED")], { ...calendar, startDate: start }, new Date(Date.UTC(2026, 9, 14)));
  const withoutOld = buildTimesheetHistory([saved(10, 5, "SUBMITTED")], { ...calendar, startDate: start }, new Date(Date.UTC(2026, 9, 14)));
  assert.deepEqual(withOld, withoutOld);
});
