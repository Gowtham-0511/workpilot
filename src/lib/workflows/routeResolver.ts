import {
  findCountryRule,
  type ApprovalRoute,
  type CountryRules,
  type RoleRoute,
  type RouteMode,
  type SubmitterRole,
} from "./rules";

/** The project leadership a route can resolve approvers from. */
export interface ProjectLeadership {
  offshoreLeadId?: string | null;
  onsiteLeadId?: string | null;
  projectManagerId: string | null;
  deliveryManagerId: string | null;
}

export type ApprovalBlockCode =
  | "NO_MATCHING_RULE"
  | "MISSING_APPROVER"
  | "SELF_APPROVAL"
  | "DUPLICATE_APPROVER";

export interface ApprovalBlockDetail {
  submitterRole: SubmitterRole;
  /** Country code of the rule that was applied ("*" for the fallback). */
  ruleCountryCode: string | null;
  /** 1-based approval level that failed, when the block is about one level. */
  level?: number;
  /** Level source such as "PROJECT_MANAGER" or "user:<id>". */
  source?: string;
  /** For duplicates: the earlier level that resolved to the same person. */
  duplicateOfLevel?: number;
  duplicateOfSource?: string;
  /** Person the failing level resolved to, when known. */
  approverId?: string;
  /** True when the route came from a role route configured on the workflow. */
  fromRoleRoute: boolean;
}

/** A route that cannot be resolved. The message is safe to show to employees. */
export class ApprovalRouteError extends Error {
  constructor(
    readonly code: ApprovalBlockCode,
    message: string,
    readonly detail: ApprovalBlockDetail
  ) {
    super(message);
    this.name = "ApprovalRouteError";
  }
}

export interface RouteStep {
  /** Where the approver came from, e.g. "OFFSHORE_LEAD" or "user:<id>". */
  source: string;
  approverId: string;
}

export type RouteOrigin = "ROLE_ROUTE" | "DEFAULT_ROLE_ROUTE" | "COUNTRY_RULE";

export interface DetailedRoute extends Pick<ApprovalRoute, "approverIds" | "mode"> {
  steps: RouteStep[];
  submitterRole: SubmitterRole;
  ruleCountryCode: string | null;
  origin: RouteOrigin;
}

/** Works out which project role the submitting employee holds. */
export function detectSubmitterRole(employeeId: string, project: ProjectLeadership): SubmitterRole {
  if (employeeId === project.projectManagerId) return "PROJECT_MANAGER";
  if (employeeId === project.deliveryManagerId) return "DELIVERY_MANAGER";
  if (employeeId === project.offshoreLeadId) return "OFFSHORE_LEAD";
  if (employeeId === project.onsiteLeadId) return "ONSITE_LEAD";
  return "TEAM_MEMBER";
}

interface LevelContext {
  employeeId: string;
  project: ProjectLeadership;
  reportingManagerId: string | null;
  base: Omit<ApprovalBlockDetail, "level" | "source">;
}

function managerFor(source: string, ctx: LevelContext): string | null {
  if (source.startsWith("user:")) return source.slice(5);
  const managers: Record<string, string | null | undefined> = {
    OFFSHORE_LEAD: ctx.project.offshoreLeadId,
    ONSITE_LEAD: ctx.project.onsiteLeadId,
    PROJECT_MANAGER: ctx.project.projectManagerId,
    DELIVERY_MANAGER: ctx.project.deliveryManagerId,
    REPORTING_MANAGER: ctx.reportingManagerId,
  };
  return managers[source] ?? null;
}

/** Resolves ordered level sources into people, blocking gaps, self-approval and duplicates. */
function resolveLevels(levels: string[], ctx: LevelContext, dedupe = false): RouteStep[] {
  if (!levels.length) {
    throw new ApprovalRouteError("MISSING_APPROVER", "Assign an approver for level 1 before submission.", { ...ctx.base, level: 1, source: "" });
  }
  const steps: RouteStep[] = [];
  levels.forEach((source, index) => {
    const level = index + 1;
    const approverId = managerFor(source, ctx);
    if (!approverId) {
      throw new ApprovalRouteError("MISSING_APPROVER", `Assign an approver for level ${level} before submission.`, { ...ctx.base, level, source });
    }
    if (approverId === ctx.employeeId) {
      throw new ApprovalRouteError("SELF_APPROVAL", `Level ${level} would require self-approval. Ask Finance to update the workflow.`, { ...ctx.base, level, source, approverId });
    }
    const earlier = steps.findIndex((step) => step.approverId === approverId);
    if (earlier >= 0) {
      if (dedupe) return;
      throw new ApprovalRouteError("DUPLICATE_APPROVER", "Two approver selections resolve to the same person. Ask Finance to update the workflow.", {
        ...ctx.base, level, source, approverId, duplicateOfLevel: earlier + 1, duplicateOfSource: steps[earlier].source,
      });
    }
    steps.push({ source, approverId });
  });
  return steps;
}

/** Converts a team-member country rule into the same shape as a role route. */
export function countryRuleAsRoute(rule: CountryRules[number]): RoleRoute & { dedupe: boolean } {
  switch (rule.approver) {
    case "PROJECT_MANAGER": return { mode: "ANY", levels: ["PROJECT_MANAGER"], dedupe: true };
    case "DELIVERY_MANAGER": return { mode: "ANY", levels: ["DELIVERY_MANAGER"], dedupe: true };
    case "EITHER_MANAGER": return { mode: "ANY", levels: ["PROJECT_MANAGER", "DELIVERY_MANAGER"], dedupe: true };
    case "BOTH_MANAGERS": return { mode: "ALL", levels: ["PROJECT_MANAGER", "DELIVERY_MANAGER"], dedupe: true };
    case "SEQUENTIAL": return { mode: "SEQUENTIAL", levels: rule.levels ?? [], dedupe: false };
    case "PARALLEL": return { mode: "ALL", levels: rule.levels ?? [], dedupe: false };
  }
}

function toRoute(steps: RouteStep[], mode: RouteMode, extra: Omit<DetailedRoute, "steps" | "approverIds" | "mode">): DetailedRoute {
  return { ...extra, steps, approverIds: steps.map((step) => step.approverId), mode };
}

/** Built-in routes for managers' own timesheets when the workflow sets none. */
function resolveDefaultRoleRoute(role: SubmitterRole, ctx: LevelContext): RouteStep[] | null {
  if (role === "PROJECT_MANAGER") {
    if (!ctx.reportingManagerId || ctx.reportingManagerId === ctx.employeeId) {
      throw new ApprovalRouteError("MISSING_APPROVER", "Assign a reporting manager before submitting the Project Manager's timesheet.", { ...ctx.base, level: 1, source: "REPORTING_MANAGER" });
    }
    return [{ source: "REPORTING_MANAGER", approverId: ctx.reportingManagerId }];
  }
  if (role === "DELIVERY_MANAGER") {
    const pm = ctx.project.projectManagerId;
    if (pm && pm !== ctx.employeeId) return [{ source: "PROJECT_MANAGER", approverId: pm }];
    if (!ctx.reportingManagerId || ctx.reportingManagerId === ctx.employeeId) {
      throw new ApprovalRouteError("MISSING_APPROVER", "Assign a Project Manager or reporting manager before submitting this timesheet.", { ...ctx.base, level: 1, source: "REPORTING_MANAGER" });
    }
    return [{ source: "REPORTING_MANAGER", approverId: ctx.reportingManagerId }];
  }
  return null;
}

/**
 * Resolves who approves a timesheet entry, with the reason for each approver.
 * Order: a role route configured on the matching country rule, then the built-in
 * manager defaults, then the country rule that applies to team members.
 */
export function resolveWorkflowRouteDetailed(
  employeeId: string,
  countryCode: string,
  project: ProjectLeadership,
  reportingManagerId: string | null,
  rules: CountryRules
): DetailedRoute {
  const submitterRole = detectSubmitterRole(employeeId, project);
  const rule = findCountryRule(rules, countryCode) ?? null;
  const ruleCountryCode = rule?.countryCode ?? null;
  const roleRoute = submitterRole === "TEAM_MEMBER" ? undefined : rule?.roleRoutes?.[submitterRole];
  const ctx: LevelContext = {
    employeeId, project, reportingManagerId,
    base: { submitterRole, ruleCountryCode, fromRoleRoute: Boolean(roleRoute) },
  };
  const extra = { submitterRole, ruleCountryCode };
  if (roleRoute) return toRoute(resolveLevels(roleRoute.levels, ctx), roleRoute.mode, { ...extra, origin: "ROLE_ROUTE" });
  const defaultSteps = resolveDefaultRoleRoute(submitterRole, ctx);
  if (defaultSteps) return toRoute(defaultSteps, "ANY", { ...extra, origin: "DEFAULT_ROLE_ROUTE" });
  if (!rule) {
    throw new ApprovalRouteError("NO_MATCHING_RULE", "The workflow has no matching country rule.", ctx.base);
  }
  const route = countryRuleAsRoute(rule);
  return toRoute(resolveLevels(route.levels, ctx, route.dedupe), route.mode, { ...extra, origin: "COUNTRY_RULE" });
}

/** Resolves approvers for submission; the result is stored as the entry's route snapshot. */
export function resolveWorkflowRoute(
  employeeId: string,
  countryCode: string,
  project: ProjectLeadership,
  reportingManagerId: string | null,
  rules: CountryRules
): Pick<ApprovalRoute, "approverIds" | "mode"> {
  const { approverIds, mode } = resolveWorkflowRouteDetailed(employeeId, countryCode, project, reportingManagerId, rules);
  return { approverIds, mode };
}
