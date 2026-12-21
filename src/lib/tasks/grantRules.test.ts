import assert from "node:assert/strict";
import { test } from "node:test";
import { employeeActivityWhere, planGrantChanges, setMemberTaskGrantsSchema, visibleToEmployeeWhere } from "./grantRules";

test("grant plan adds new tasks, revokes dropped ones and keeps unchanged ones", () => {
  const plan = planGrantChanges(["a", "b"], ["b", "c"], []);
  assert.deepEqual(plan, { grant: ["c"], revoke: ["a"], alreadyOnProject: [] });
});

test("tasks the whole project already has are never granted individually", () => {
  const plan = planGrantChanges(["wide"], ["wide", "extra"], ["wide"]);
  assert.deepEqual(plan.grant, ["extra"]);
  assert.deepEqual(plan.revoke, ["wide"], "a grant made redundant by a project-wide task is cleaned up");
  assert.deepEqual(plan.alreadyOnProject, ["wide"]);
});

test("an empty request revokes every grant", () => {
  assert.deepEqual(planGrantChanges(["a", "b"], [], []), { grant: [], revoke: ["a", "b"], alreadyOnProject: [] });
});

test("grant input is validated and de-duplicated", () => {
  assert.equal(setMemberTaskGrantsSchema.safeParse({ allocationId: "", taskIds: [] }).success, false);
  assert.equal(setMemberTaskGrantsSchema.safeParse({ allocationId: "x", taskIds: [""] }).success, false);
  assert.deepEqual(setMemberTaskGrantsSchema.parse({ allocationId: "x", taskIds: ["t", "t"] }).taskIds, ["t"]);
});

test("visibility allows project-wide tasks or tasks granted on the employee's active allocation", () => {
  assert.deepEqual(visibleToEmployeeWhere("emp"), {
    OR: [
      { isProjectWide: true },
      { employeeGrants: { some: { isActive: true, employeeAllocation: { employeeId: "emp", isActive: true } } } },
    ],
  });
  const where = employeeActivityWhere("emp", ["p1"]);
  assert.deepEqual(where.projectId, { in: ["p1"] });
  assert.equal(where.isActive, true);
});
