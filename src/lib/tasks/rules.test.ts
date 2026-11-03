import assert from "node:assert/strict";
import { test } from "node:test";
import { projectTaskSchema, resolveTaskIds, taskNameKey, taskSchema } from "./rules";

test("tasks require an explicit supported billing type", () => {
  const value = { name: "Exploration", description: "", isDefault: false, isActive: true };
  assert.equal(taskSchema.safeParse(value).success, false);
  assert.equal(taskSchema.safeParse({ ...value, billingType: "OTHER" }).success, false);
  assert.equal(taskSchema.parse({ ...value, billingType: "NON_BILLABLE" }).billingType, "NON_BILLABLE");
});

test("task identity ignores casing, surrounding space and repeated whitespace", () => {
  assert.equal(taskNameKey("  EXPLORATION  "), taskNameKey("Exploration"));
  assert.equal(taskNameKey("Code\t Review"), taskNameKey("Code Review"));
  assert.equal(taskNameKey("Ｅxploration"), taskNameKey("Exploration"));
});
test("opting out excludes defaults but retains explicitly selected tasks", () => {
  assert.deepEqual(resolveTaskIds(["custom"], ["default"], false), ["custom"]);
  assert.deepEqual(resolveTaskIds(["default"], ["default"], false), ["default"]);
  assert.deepEqual(resolveTaskIds([], ["default"], false), []);
});
test("opting in unions defaults and selected tasks without duplicate assignments", () => {
  assert.deepEqual(resolveTaskIds(["explore", "explore", "custom"], ["explore", "review"], true), ["explore", "custom", "review"]);
});
test("task validation rejects blank names, non-boolean defaults and invalid assignment IDs", () => {
  assert.equal(taskSchema.safeParse({ name: "  ", billingType: "BILLABLE", description: "", isDefault: false, isActive: true }).success, false);
  assert.equal(taskSchema.safeParse({ name: "Exploration", billingType: "BILLABLE", description: "", isDefault: "false", isActive: true }).success, false);
  assert.equal(projectTaskSchema.safeParse({ taskIds: [""] }).success, false);
  assert.equal(projectTaskSchema.parse({}).includeDefaultTasks, false);
});
