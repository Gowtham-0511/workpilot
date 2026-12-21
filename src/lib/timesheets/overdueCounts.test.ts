import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { countOverdueRowsForMembers } from "./overdueCounts";

describe("countOverdueRowsForMembers", () => {
  it("counts every overdue week of each project member", () => {
    const overdue = ["alice", "alice", "bob", "carol"];
    assert.equal(countOverdueRowsForMembers(overdue, ["alice", "bob"]), 3);
  });

  it("counts a member shared by two projects in both", () => {
    const overdue = ["alice", "bob"];
    assert.equal(countOverdueRowsForMembers(overdue, ["alice"]), 1);
    assert.equal(countOverdueRowsForMembers(overdue, ["alice", "bob"]), 2);
  });

  it("returns zero for a project with no members or no overdue rows", () => {
    assert.equal(countOverdueRowsForMembers(["alice"], []), 0);
    assert.equal(countOverdueRowsForMembers([], ["alice"]), 0);
  });
});
