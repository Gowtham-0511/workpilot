import assert from "node:assert/strict";
import test from "node:test";
import { copyFirstWorkingDay, type CopyableDay } from "./copyRowDays";

const open: CopyableDay = { isOpen: true, maxHours: 8 };
const closed: CopyableDay = { isOpen: false, maxHours: 0 };
const monToSun = [open, open, open, open, open, closed, closed];

test("an empty row is not filled with 8 hours (DF_0050)", () => {
  const result = copyFirstWorkingDay([0, 0, 0, 0, 0, 0, 0], ["", "", "", "", "", "", ""], monToSun);
  assert.equal(result.ok, false);
});

test("copies the first working day's hours and note to the other working days", () => {
  const result = copyFirstWorkingDay([6, 0, 0, 0, 0, 0, 0], ["Sprint work", "", "", "", "", "", ""], monToSun);
  assert.ok(result.ok);
  assert.deepEqual(result.hours, [6, 6, 6, 6, 6, 0, 0]);
  assert.deepEqual(result.notes, ["Sprint work", "Sprint work", "Sprint work", "Sprint work", "Sprint work", "", ""]);
});

test("works when the week starts on Sunday (DF_0051)", () => {
  const sunToSat = [closed, open, open, open, open, open, closed];
  const result = copyFirstWorkingDay([0, 8, 0, 0, 0, 0, 0], ["", "Dev", "", "", "", "", ""], sunToSat);
  assert.ok(result.ok);
  assert.deepEqual(result.hours, [0, 8, 8, 8, 8, 8, 0]);
});

test("a note alone copies the note with zero hours, and partial leave caps hours", () => {
  const days = [open, { isOpen: true, maxHours: 4 }, closed, open, open, closed, closed];
  const result = copyFirstWorkingDay([8, 0, 0, 0, 0, 0, 0], ["x", "", "", "", "", "", ""], days);
  assert.ok(result.ok);
  assert.deepEqual(result.hours, [8, 4, 0, 8, 8, 0, 0]);
  const noteOnly = copyFirstWorkingDay([0, 0, 0, 0, 0, 0, 0], ["Holiday cover", "", "", "", "", "", ""], monToSun);
  assert.ok(noteOnly.ok);
  assert.deepEqual(noteOnly.hours, [0, 0, 0, 0, 0, 0, 0]);
});
