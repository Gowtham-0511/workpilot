import assert from "node:assert/strict";
import test from "node:test";
import { canManageProjectsIssue } from "./rules";

test("interns cannot be marked as able to manage projects (DF_0035)", () => {
  assert.match(canManageProjectsIssue("INTERN", true) ?? "", /Interns/);
  assert.equal(canManageProjectsIssue("INTERN", false), null);
  assert.equal(canManageProjectsIssue("INTERN", undefined), null);
  assert.equal(canManageProjectsIssue("FULL_TIME", true), null);
});
