import assert from "node:assert/strict";
import test from "node:test";
import { countCurrentProjects } from "./projectCounts";

const now = new Date("2026-12-22T10:00:00Z");

test("counts every current project for each employee", () => {
  const counts = countCurrentProjects([
    { employeeId: "a", endDate: null },
    { employeeId: "a", endDate: new Date("2027-01-22") },
    { employeeId: "b", endDate: null },
  ], now);
  assert.deepEqual(counts, { a: 2, b: 1 });
});

test("ignores assignments that ended, but keeps one ending today", () => {
  const counts = countCurrentProjects([
    { employeeId: "a", endDate: new Date("2026-12-11") },
    { employeeId: "b", endDate: new Date("2026-12-22") },
  ], now);
  assert.deepEqual(counts, { b: 1 });
});
