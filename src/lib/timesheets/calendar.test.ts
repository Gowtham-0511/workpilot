import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { missingWorkHours, weekEndDay } from "./calendar";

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
