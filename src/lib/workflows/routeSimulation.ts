import { resolveEntryApprovers } from "../timesheets/approvalPolicy";
import type { CountryRules, SubmitterRole } from "./rules";
import {
  ApprovalRouteError,
  detectSubmitterRole,
  resolveWorkflowRouteDetailed,
  type DetailedRoute,
  type ProjectLeadership,
  type RouteStep,
} from "./routeResolver";

export interface SimulationInput {
  employeeId: string;
  countryCode: string;
  project: ProjectLeadership;
  reportingManagerId: string | null;
  /** null simulates "Existing manager approval rules" (no workflow assigned). */
  rules: CountryRules | null;
}

export type SimulationOutcome =
  | { status: "RESOLVED"; route: DetailedRoute }
  | { status: "BLOCKED"; error: ApprovalRouteError };

function sourceForApprover(approverId: string, project: ProjectLeadership, reportingManagerId: string | null): string {
  if (approverId === project.projectManagerId) return "PROJECT_MANAGER";
  if (approverId === project.deliveryManagerId) return "DELIVERY_MANAGER";
  if (approverId === reportingManagerId) return "REPORTING_MANAGER";
  return `user:${approverId}`;
}

/** Mirrors the submission path used when a project has no approval workflow. */
function simulateExistingManagerRules(input: SimulationInput): SimulationOutcome {
  const submitterRole = detectSubmitterRole(input.employeeId, input.project);
  const ids = resolveEntryApprovers(input.employeeId, { ...input.project, isActive: true }, input.reportingManagerId);
  if (!ids.length) {
    return {
      status: "BLOCKED",
      error: new ApprovalRouteError("MISSING_APPROVER", "A reporting manager or project approver must be assigned before submission.", {
        submitterRole, ruleCountryCode: null, level: 1, source: "REPORTING_MANAGER", fromRoleRoute: false,
      }),
    };
  }
  const steps: RouteStep[] = ids.map((approverId) => ({ approverId, source: sourceForApprover(approverId, input.project, input.reportingManagerId) }));
  return { status: "RESOLVED", route: { steps, approverIds: ids, mode: "ANY", submitterRole, ruleCountryCode: null, origin: "COUNTRY_RULE" } };
}

/** Runs the same resolver the submission path uses, without touching the database. */
export function simulateRoute(input: SimulationInput): SimulationOutcome {
  if (!input.rules) return simulateExistingManagerRules(input);
  try {
    const route = resolveWorkflowRouteDetailed(input.employeeId, input.countryCode, input.project, input.reportingManagerId, input.rules);
    return { status: "RESOLVED", route };
  } catch (error) {
    if (error instanceof ApprovalRouteError) return { status: "BLOCKED", error };
    throw error;
  }
}

export interface WhatIfScenario {
  role: SubmitterRole;
  countryCode: string;
  hasProjectManager: boolean;
  hasDeliveryManager: boolean;
  hasOffshoreLead: boolean;
  hasOnsiteLead: boolean;
  hasReportingManager: boolean;
  rules: CountryRules | null;
}

/** Placeholder ids for the what-if simulator; each one is a role, not a person. */
export const WHAT_IF_SUBMITTER = "submitter";

/** Builds a simulation for a hypothetical employee holding `role` on a project. */
export function buildWhatIfInput(scenario: WhatIfScenario): SimulationInput {
  const holder = (role: SubmitterRole, present: boolean) =>
    scenario.role === role ? WHAT_IF_SUBMITTER : present ? role : null;
  return {
    employeeId: WHAT_IF_SUBMITTER,
    countryCode: scenario.countryCode,
    reportingManagerId: scenario.hasReportingManager ? "REPORTING_MANAGER" : null,
    rules: scenario.rules,
    project: {
      projectManagerId: holder("PROJECT_MANAGER", scenario.hasProjectManager),
      deliveryManagerId: holder("DELIVERY_MANAGER", scenario.hasDeliveryManager),
      offshoreLeadId: holder("OFFSHORE_LEAD", scenario.hasOffshoreLead),
      onsiteLeadId: holder("ONSITE_LEAD", scenario.hasOnsiteLead),
    },
  };
}
