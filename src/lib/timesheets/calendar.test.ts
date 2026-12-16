import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addUtcDays, formatDateKey, getWeekBoundaries, missingWorkHours, utcWeekdayName, weekEndDay } from "./calendar";

describe("weekEndDay", () => {
  it("shows Sunday for viewers ahead of and behind the server", () => {
    for (const timeZone of ["Asia/Kolkata", "UTC", "America/New_York"]) {
      const shown = weekEndDay("2026-12-06T23:59:59.999Z").toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric" });
      assert.equal(shown, "Dec 6", timeZone);
    }
  });
});

describe("missingWorkHours", () => {
  const week = [8, 8, 8, 8, 8, 0, 0];
  it("is zero for a complete week", () => {
    assert.equal(missingWorkHours(week, [8, 8, 8, 8, 8, 0, 0]), 0);
  });
  it("does not let weekend hours cover a short working day", () => {
    assert.equal(missingWorkHours(week, [8, 8, 8, 8, 0, 8, 0]), 8);
  });
  it("still asks for every working day in a week with leave", () => {
    assert.equal(missingWorkHours([0, 8, 8, 8, 8, 0, 0], [0, 8, 8, 8, 0, 0, 0]), 8);
  });
});

describe("UTC week boundaries", () => {
  it("week starts Monday 00:00 UTC and ends Sunday 23:59:59.999 UTC", () => {
    const { weekStart, weekEnd } = getWeekBoundaries(new Date("2026-12-17T10:00:00Z"));
    assert.equal(weekStart.toISOString(), "2026-12-14T00:00:00.000Z");
    assert.equal(weekEnd.toISOString(), "2026-12-20T23:59:59.999Z");
  });

  it("Sunday belongs to the week that started the previous Monday", () => {
    assert.equal(getWeekBoundaries(new Date("2026-12-20T23:00:00Z")).weekStart.toISOString(), "2026-12-14T00:00:00.000Z");
    assert.equal(getWeekBoundaries(new Date("2026-12-21T00:00:00Z")).weekStart.toISOString(), "2026-12-21T00:00:00.000Z");
  });

  it("a YYYY-MM-DD week parameter maps to the same weekStart on every server", () => {
    const fromParameter = getWeekBoundaries(new Date("2026-12-16")).weekStart;
    const fromInstant = getWeekBoundaries(new Date("2026-12-16T18:29:00Z")).weekStart;
    assert.equal(fromParameter.getTime(), fromInstant.getTime());
  });

  it("day keys and weekday names are read in UTC", () => {
    const monday = new Date("2026-12-14T00:00:00Z");
    assert.equal(formatDateKey(monday), "2026-12-14");
    assert.equal(utcWeekdayName(monday), "monday");
    assert.equal(formatDateKey(addUtcDays(monday, 6)), "2026-12-20");
    assert.equal(utcWeekdayName(addUtcDays(monday, 6)), "sunday");
  });
});
