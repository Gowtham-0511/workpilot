import assert from "node:assert/strict";
import test from "node:test";
import { departmentSchema, designationSchema, normalizeUnitName, projectRoleSchema, roleSchema } from "./rules";

test("blank and whitespace-only records are rejected (DF_0038, DF_0040)", () => {
  assert.equal(departmentSchema.safeParse({ code: "  ", name: "  ", description: "", isActive: true }).success, false);
  assert.equal(designationSchema.safeParse({ name: "   ", level: 1, description: null, isActive: true }).success, false);
  assert.equal(projectRoleSchema.safeParse({ name: "  ", description: "", isActive: true }).success, false);
  assert.equal(roleSchema.safeParse({ name: "--", description: "", isActive: true }).success, false);
});

test("names are trimmed and inner spaces collapsed", () => {
  assert.equal(normalizeUnitName("  Senior   Developer "), "Senior Developer");
  const parsed = designationSchema.parse({ name: " Developer ", level: 2, description: "  ", isActive: true });
  assert.equal(parsed.name, "Developer");
  assert.equal(parsed.description, null);
});

test("department codes are upper-cased and limited to safe characters", () => {
  assert.equal(departmentSchema.parse({ code: " eng ", name: "Engineering", description: "", isActive: true }).code, "ENG");
  assert.equal(departmentSchema.safeParse({ code: "E N", name: "Engineering", description: "", isActive: true }).success, false);
});
