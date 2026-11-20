import test from "node:test";
import assert from "node:assert/strict";
import { countryRulesSchema } from "./rules";
import { ApprovalRouteError, detectSubmitterRole, resolveWorkflowRouteDetailed } from "./routeResolver";
import { simulateRoute } from "./routeSimulation";
import { explainRouteBlock } from "./routeExplain";

const project = { projectManagerId: "pm", deliveryManagerId: "dm", offshoreLeadId: "offshore", onsiteLeadId: "onsite" };
const countryName = (code: string) => (code === "*" ? "All other countries" : code === "IN" ? "India" : code);
const names: Record<string, string> = { pm: "Gowtham", dm: "Kalaiselvan", offshore: "Abishek", onsite: "Deeban", reporter: "Priya" };
const nameOf = (id: string) => names[id];

const rules = countryRulesSchema.parse([
  {
    countryCode: "IN",
    approver: "SEQUENTIAL",
    levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "PROJECT_MANAGER"],
    roleRoutes: {
      DELIVERY_MANAGER: { mode: "ANY", levels: ["REPORTING_MANAGER"] },
      OFFSHORE_LEAD: { mode: "SEQUENTIAL", levels: ["DELIVERY_MANAGER", "PROJECT_MANAGER"] },
    },
  },
  { countryCode: "*", approver: "PROJECT_MANAGER" },
]);

function blocked(run: () => unknown): ApprovalRouteError {
  try {
    run();
  } catch (error) {
    if (error instanceof ApprovalRouteError) return error;
    throw error;
  }
  throw new Error("Expected the route to be blocked.");
}

test("detects the submitter's project role", () => {
  assert.equal(detectSubmitterRole("pm", project), "PROJECT_MANAGER");
  assert.equal(detectSubmitterRole("dm", project), "DELIVERY_MANAGER");
  assert.equal(detectSubmitterRole("offshore", project), "OFFSHORE_LEAD");
  assert.equal(detectSubmitterRole("onsite", project), "ONSITE_LEAD");
  assert.equal(detectSubmitterRole("someone", project), "TEAM_MEMBER");
});

test("a role route on the country rule overrides the built-in default", () => {
  const dm = resolveWorkflowRouteDetailed("dm", "IN", project, "reporter", rules);
  assert.deepEqual(dm.approverIds, ["reporter"]);
  assert.equal(dm.origin, "ROLE_ROUTE");
  const dmElsewhere = resolveWorkflowRouteDetailed("dm", "US", project, "reporter", rules);
  assert.deepEqual(dmElsewhere.approverIds, ["pm"]);
  assert.equal(dmElsewhere.origin, "DEFAULT_ROLE_ROUTE");
});

test("leads use their own route when set, otherwise the team route", () => {
  const offshore = resolveWorkflowRouteDetailed("offshore", "IN", project, "reporter", rules);
  assert.deepEqual(offshore.steps, [
    { source: "DELIVERY_MANAGER", approverId: "dm" },
    { source: "PROJECT_MANAGER", approverId: "pm" },
  ]);
  assert.equal(offshore.mode, "SEQUENTIAL");
  const onsite = resolveWorkflowRouteDetailed("onsite", "IN", project, "reporter", rules);
  assert.deepEqual(onsite.approverIds, ["offshore", "dm", "pm"]);
  assert.equal(onsite.origin, "COUNTRY_RULE");
});

test("role routes are validated like levels", () => {
  const parsed = countryRulesSchema.safeParse([
    { countryCode: "*", approver: "PROJECT_MANAGER", roleRoutes: { PROJECT_MANAGER: { mode: "ANY", levels: [] } } },
  ]);
  assert.equal(parsed.success, false);
  const duplicate = countryRulesSchema.safeParse([
    { countryCode: "*", approver: "PROJECT_MANAGER", roleRoutes: { PROJECT_MANAGER: { mode: "ALL", levels: ["REPORTING_MANAGER", "REPORTING_MANAGER"] } } },
  ]);
  assert.equal(duplicate.success, false);
});

test("block details identify the failing level and its source", () => {
  const noLead = blocked(() => resolveWorkflowRouteDetailed("employee", "IN", { ...project, offshoreLeadId: null }, "reporter", rules));
  assert.equal(noLead.code, "MISSING_APPROVER");
  assert.equal(noLead.detail.level, 1);
  assert.equal(noLead.detail.source, "OFFSHORE_LEAD");
  const self = blocked(() => resolveWorkflowRouteDetailed("offshore", "IN", project, "reporter", countryRulesSchema.parse([
    { countryCode: "*", approver: "SEQUENTIAL", levels: ["OFFSHORE_LEAD", "PROJECT_MANAGER"] },
  ])));
  assert.equal(self.code, "SELF_APPROVAL");
  assert.equal(self.detail.submitterRole, "OFFSHORE_LEAD");
  const duplicate = blocked(() => resolveWorkflowRouteDetailed("employee", "IN", { ...project, deliveryManagerId: "offshore" }, "reporter", rules));
  assert.equal(duplicate.code, "DUPLICATE_APPROVER");
  assert.equal(duplicate.detail.duplicateOfLevel, 1);
});

test("explanations name the people involved and say where to fix it", () => {
  const self = blocked(() => resolveWorkflowRouteDetailed("offshore", "IN", project, "reporter", countryRulesSchema.parse([
    { countryCode: "IN", approver: "SEQUENTIAL", levels: ["OFFSHORE_LEAD", "PROJECT_MANAGER"] },
    { countryCode: "*", approver: "PROJECT_MANAGER" },
  ])));
  const explained = explainRouteBlock(self, { nameOf, countryName, projectName: "TEST-002" });
  assert.match(explained.reason, /Abishek/);
  assert.match(explained.fixes[0].text, /"Offshore Lead submits" route for India/);
  assert.equal(explained.fixes[0].target, "WORKFLOW");

  const noLead = blocked(() => resolveWorkflowRouteDetailed("employee", "IN", { ...project, offshoreLeadId: null }, "reporter", rules));
  const missing = explainRouteBlock(noLead, { nameOf, countryName, projectName: "TEST-003" });
  assert.match(missing.reason, /TEST-003's Offshore Lead/);
  assert.equal(missing.fixes[0].target, "PROJECT");
});

test("projects without a workflow simulate the existing manager rules", () => {
  const team = simulateRoute({ employeeId: "employee", countryCode: "IN", project, reportingManagerId: "reporter", rules: null });
  assert.equal(team.status, "RESOLVED");
  assert.deepEqual(team.status === "RESOLVED" && team.route.steps, [
    { approverId: "pm", source: "PROJECT_MANAGER" },
    { approverId: "dm", source: "DELIVERY_MANAGER" },
  ]);
  const pm = simulateRoute({ employeeId: "pm", countryCode: "IN", project, reportingManagerId: null, rules: null });
  assert.equal(pm.status, "BLOCKED");
});
