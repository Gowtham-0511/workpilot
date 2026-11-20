import test from "node:test";
import assert from "node:assert/strict";
import { countryRulesSchema, submitterRoles } from "./rules";
import { isSameSelection, layoutCanvas, levelSourceLabel } from "./canvasModel";

const rules = countryRulesSchema.parse([
  {
    countryCode: "IN",
    approver: "SEQUENTIAL",
    levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "PROJECT_MANAGER"],
    roleRoutes: { DELIVERY_MANAGER: { mode: "ANY", levels: ["REPORTING_MANAGER"] } },
  },
  { countryCode: "*", approver: "PROJECT_MANAGER" },
]);

test("lays out one branch per country and submitting role", () => {
  const layout = layoutCanvas(rules);
  const count = (kind: string) => layout.nodes.filter((node) => node.kind === kind).length;
  assert.equal(count("TRIGGER"), 1);
  assert.equal(count("COUNTRY"), 2);
  assert.equal(count("ROLE"), 2 * submitterRoles.length);
  assert.equal(count("APPROVAL"), 2 * submitterRoles.length);
  const ids = new Set(layout.nodes.map((node) => node.id));
  for (const edge of layout.edges) {
    assert.ok(ids.has(edge.from) && ids.has(edge.to), `edge ${edge.id} points at a missing node`);
  }
});

test("marks custom routes and flags leads who would approve themselves", () => {
  const approvals = layoutCanvas(rules).nodes.flatMap((node) => (node.kind === "APPROVAL" && node.ruleIndex === 0 ? [node] : []));
  const byRole = new Map(approvals.map((node) => [node.role, node]));
  assert.equal(byRole.get("DELIVERY_MANAGER")?.custom, true);
  assert.deepEqual(byRole.get("DELIVERY_MANAGER")?.levels, ["REPORTING_MANAGER"]);
  assert.equal(byRole.get("PROJECT_MANAGER")?.custom, false);
  assert.match(byRole.get("OFFSHORE_LEAD")?.warning ?? "", /Offshore Leads would have to approve their own/);
  assert.equal(byRole.get("ONSITE_LEAD")?.warning, null);
});

test("labels level sources and compares selections", () => {
  assert.equal(levelSourceLabel("OFFSHORE_LEAD", () => undefined), "Offshore Lead");
  assert.equal(levelSourceLabel("user:abc", (id) => (id === "abc" ? "Abishek" : undefined)), "Abishek");
  assert.equal(levelSourceLabel("", () => undefined), "Choose an approver");
  assert.ok(isSameSelection({ kind: "ROUTE", ruleIndex: 0, role: "PROJECT_MANAGER" }, { kind: "ROUTE", ruleIndex: 0, role: "PROJECT_MANAGER" }));
  assert.ok(!isSameSelection({ kind: "COUNTRY", ruleIndex: 0 }, { kind: "COUNTRY", ruleIndex: 1 }));
});
