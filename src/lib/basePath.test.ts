import { test } from "node:test";
import assert from "node:assert/strict";
import { withBasePath } from "./basePath";

test("prefixes an app path with the base path", () => {
  assert.equal(withBasePath("/api/approvals", "/chronos"), "/chronos/api/approvals");
});

test("tolerates a trailing slash on the base path", () => {
  assert.equal(withBasePath("/login", "/chronos/"), "/chronos/login");
});

test("returns the path unchanged when served from root", () => {
  assert.equal(withBasePath("/dashboard", ""), "/dashboard");
});

test("rejects relative paths so mistakes surface early", () => {
  assert.throws(() => withBasePath("api/approvals", "/chronos"));
});
