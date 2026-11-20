import { approvalLevelLabels, submitterRoleLabels } from "./rules";
import type { ApprovalRouteError } from "./routeResolver";

/** Where a fix is made, so the UI can link or open the right place. */
export type FixTarget = "WORKFLOW" | "PROJECT" | "EMPLOYEE" | "ALLOCATION";

export interface RouteFix {
  text: string;
  target: FixTarget;
}

export interface RouteBlockExplanation {
  title: string;
  reason: string;
  fixes: RouteFix[];
}

export interface ExplainContext {
  /** Display name for a person id, when real people are being simulated. */
  nameOf?: (id: string) => string | undefined;
  /** Display name for a country code ("*" is the fallback rule). */
  countryName: (code: string) => string;
  employeeName?: string;
  projectName?: string;
}

/** Human label for a level source such as "OFFSHORE_LEAD" or "user:<id>". */
export function describeSource(source: string, ctx: Pick<ExplainContext, "nameOf">): string {
  if (source.startsWith("user:")) {
    const name = ctx.nameOf?.(source.slice(5));
    return name ? `the named approver ${name}` : "a named approver";
  }
  const label = approvalLevelLabels[source as keyof typeof approvalLevelLabels];
  return label ? `the ${label}` : "an approver";
}

function routeName(error: ApprovalRouteError, ctx: ExplainContext): string {
  const { submitterRole, ruleCountryCode, fromRoleRoute } = error.detail;
  const country = ruleCountryCode ? ctx.countryName(ruleCountryCode) : "this workflow";
  if (fromRoleRoute) return `the "${submitterRoleLabels[submitterRole]} submits" route for ${country}`;
  return `the ${country} rule`;
}

function withName(label: string, id: string | undefined, ctx: ExplainContext): string {
  const name = id ? ctx.nameOf?.(id) : undefined;
  return name ? `${label} (${name})` : label;
}

function explainMissing(error: ApprovalRouteError, ctx: ExplainContext): RouteBlockExplanation {
  const { level, source = "", submitterRole } = error.detail;
  const who = ctx.employeeName ?? `this ${submitterRoleLabels[submitterRole]}`;
  const project = ctx.projectName ?? "the project";
  if (source === "REPORTING_MANAGER") {
    const pmNote = submitterRole === "DELIVERY_MANAGER" && !error.detail.fromRoleRoute
      ? ` A Delivery Manager's timesheet goes to the Project Manager, or to their Reporting Manager when ${project} has no other Project Manager. Neither is set.`
      : "";
    return {
      title: "No Reporting Manager",
      reason: `Level ${level ?? 1} needs ${who}'s Reporting Manager, but none is set.${pmNote}`,
      fixes: [
        { text: `Set an active reporting manager for ${who}.`, target: "EMPLOYEE" },
        ...(submitterRole === "DELIVERY_MANAGER" ? [{ text: `Or assign a different Project Manager on ${project}.`, target: "PROJECT" as const }] : []),
        { text: `Or change ${routeName(error, ctx)} so it doesn't use the Reporting Manager.`, target: "WORKFLOW" },
      ],
    };
  }
  if (source.startsWith("user:")) {
    return {
      title: "Named approver unavailable",
      reason: `Level ${level} is a named person who is inactive or no longer exists.`,
      fixes: [{ text: `Pick another person for level ${level} in ${routeName(error, ctx)}.`, target: "WORKFLOW" }],
    };
  }
  const role = approvalLevelLabels[source as keyof typeof approvalLevelLabels];
  if (!role) {
    return {
      title: "Approver not chosen",
      reason: `Level ${level ?? 1} of ${routeName(error, ctx)} has no approver selected.`,
      fixes: [{ text: `Choose an approver for level ${level ?? 1}, or remove that level.`, target: "WORKFLOW" }],
    };
  }
  return {
    title: `No ${role} assigned`,
    reason: `Level ${level} needs ${project}'s ${role}, but nobody is assigned to that role.`,
    fixes: [
      { text: `Assign a ${role} on ${project}.`, target: "PROJECT" },
      { text: `Or remove the ${role} level from ${routeName(error, ctx)}.`, target: "WORKFLOW" },
    ],
  };
}

function explainSelf(error: ApprovalRouteError, ctx: ExplainContext): RouteBlockExplanation {
  const { level, source = "", submitterRole, approverId, ruleCountryCode, fromRoleRoute } = error.detail;
  const role = submitterRoleLabels[submitterRole];
  const country = ruleCountryCode ? ctx.countryName(ruleCountryCode) : "this country";
  const person = withName(describeSource(source, ctx), approverId, ctx);
  const fixes: RouteFix[] = [];
  if (!fromRoleRoute && submitterRole !== "TEAM_MEMBER") {
    fixes.push({ text: `Add a "${role} submits" route for ${country} so their own timesheets go to someone else, such as their Reporting Manager.`, target: "WORKFLOW" });
  }
  fixes.push({ text: `${fixes.length ? "Or remove" : "Remove"} ${describeSource(source, ctx)} from ${routeName(error, ctx)}.`, target: "WORKFLOW" });
  if (!source.startsWith("user:") && source !== "REPORTING_MANAGER") {
    fixes.push({ text: `Or assign a different person to that role on ${ctx.projectName ?? "the project"}.`, target: "PROJECT" });
  }
  return {
    title: "Would approve their own timesheet",
    reason: `Level ${level} is ${person}, which is the person submitting. Nobody can approve their own timesheet.`,
    fixes,
  };
}

function explainDuplicate(error: ApprovalRouteError, ctx: ExplainContext): RouteBlockExplanation {
  const { level, source = "", duplicateOfLevel, duplicateOfSource = "", approverId } = error.detail;
  const person = (approverId && ctx.nameOf?.(approverId)) ?? "the same person";
  return {
    title: "Same person on two levels",
    reason: `Level ${duplicateOfLevel} (${describeSource(duplicateOfSource, ctx)}) and level ${level} (${describeSource(source, ctx)}) are both ${person}.`,
    fixes: [
      { text: `Remove one of those levels from ${routeName(error, ctx)}.`, target: "WORKFLOW" },
      { text: `Or assign different people to those roles on ${ctx.projectName ?? "the project"}.`, target: "PROJECT" },
    ],
  };
}

/** Turns a blocked route into a reason and concrete fixes Finance can act on. */
export function explainRouteBlock(error: ApprovalRouteError, ctx: ExplainContext): RouteBlockExplanation {
  switch (error.code) {
    case "NO_MATCHING_RULE":
      return {
        title: "No rule for this country",
        reason: "The workflow has no rule for this employee's country and no \"All other countries\" fallback.",
        fixes: [{ text: "Add an \"All other countries\" rule to the workflow.", target: "WORKFLOW" }],
      };
    case "MISSING_APPROVER":
      return explainMissing(error, ctx);
    case "SELF_APPROVAL":
      return explainSelf(error, ctx);
    case "DUPLICATE_APPROVER":
      return explainDuplicate(error, ctx);
  }
}
