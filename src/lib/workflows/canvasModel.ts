import {
  approvalLevelLabels,
  approverLabels,
  defaultRoleRouteLabels,
  routeModeLabels,
  submitterRoleLabels,
  submitterRoles,
  type CountryRules,
  type RouteMode,
  type SubmitterRole,
} from "./rules";
import { countryRuleAsRoute } from "./routeResolver";

/** What the inspector edits when a node is selected. */
export type CanvasSelection =
  | { kind: "WORKFLOW" }
  | { kind: "COUNTRY"; ruleIndex: number }
  | { kind: "ROUTE"; ruleIndex: number; role: SubmitterRole };

interface NodeBase {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  selection: CanvasSelection | null;
}

export type CanvasNode =
  | (NodeBase & { kind: "TRIGGER" })
  | (NodeBase & { kind: "COUNTRY"; countryCode: string; ruleIndex: number })
  | (NodeBase & { kind: "ROLE"; role: SubmitterRole; custom: boolean; ruleIndex: number })
  | (NodeBase & {
    kind: "APPROVAL";
    ruleIndex: number;
    role: SubmitterRole;
    title: string;
    levels: string[];
    mode: RouteMode | null;
    custom: boolean;
    warning: string | null;
  })
  | (NodeBase & { kind: "ADD_COUNTRY" });

export interface CanvasEdge {
  id: string;
  from: string;
  to: string;
  muted: boolean;
}

export interface CanvasLayout {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  width: number;
  height: number;
}

const COLUMN_X = { trigger: 24, country: 272, role: 532, approval: 792 } as const;
const WIDTH = { trigger: 196, country: 216, role: 216, approval: 288 } as const;
const ROLE_HEIGHT = 52;
const ROW_GAP = 14;
const GROUP_GAP = 36;
const MAX_VISIBLE_LEVELS = 4;

function approvalHeight(levelCount: number): number {
  return 50 + Math.min(Math.max(levelCount, 1), MAX_VISIBLE_LEVELS) * 22 + (levelCount > MAX_VISIBLE_LEVELS ? 18 : 0);
}

/** Warns when a route asks the submitter to approve their own timesheet. */
export function selfApprovalWarning(role: SubmitterRole, levels: string[]): string | null {
  if (role === "TEAM_MEMBER" || !levels.includes(role)) return null;
  return `${submitterRoleLabels[role]}s would have to approve their own timesheets.`;
}

interface RouteView {
  title: string;
  levels: string[];
  mode: RouteMode | null;
  custom: boolean;
  warning: string | null;
}

function describeRoute(rule: CountryRules[number], role: SubmitterRole): RouteView {
  const team = countryRuleAsRoute(rule);
  if (role === "TEAM_MEMBER") {
    return { title: approverLabels[rule.approver], levels: team.levels, mode: team.mode, custom: true, warning: null };
  }
  const custom = rule.roleRoutes?.[role];
  if (custom) {
    return { title: routeModeLabels[custom.mode], levels: custom.levels, mode: custom.mode, custom: true, warning: selfApprovalWarning(role, custom.levels) };
  }
  if (role === "OFFSHORE_LEAD" || role === "ONSITE_LEAD") {
    return { title: defaultRoleRouteLabels[role], levels: team.levels, mode: team.mode, custom: false, warning: selfApprovalWarning(role, team.levels) };
  }
  const levels = role === "PROJECT_MANAGER" ? ["REPORTING_MANAGER"] : ["PROJECT_MANAGER", "REPORTING_MANAGER"];
  return { title: `Built-in: ${defaultRoleRouteLabels[role]}`, levels, mode: null, custom: false, warning: null };
}

/** Lays out a left-to-right graph: submitted → country → who submits → approvers. */
export function layoutCanvas(rules: CountryRules): CanvasLayout {
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  let cursor = 24;
  rules.forEach((rule, ruleIndex) => {
    const groupTop = cursor;
    const countryId = `country-${ruleIndex}`;
    for (const role of submitterRoles) {
      const view = describeRoute(rule, role);
      const height = Math.max(ROLE_HEIGHT, approvalHeight(view.levels.length));
      const roleId = `role-${ruleIndex}-${role}`;
      const approvalId = `approval-${ruleIndex}-${role}`;
      const selection: CanvasSelection = { kind: "ROUTE", ruleIndex, role };
      nodes.push({ kind: "ROLE", id: roleId, role, custom: view.custom, ruleIndex, selection,
        x: COLUMN_X.role, y: cursor + (height - ROLE_HEIGHT) / 2, width: WIDTH.role, height: ROLE_HEIGHT });
      nodes.push({ kind: "APPROVAL", id: approvalId, ruleIndex, role, selection, ...view,
        x: COLUMN_X.approval, y: cursor, width: WIDTH.approval, height: approvalHeight(view.levels.length) });
      edges.push({ id: `${countryId}->${roleId}`, from: countryId, to: roleId, muted: !view.custom });
      edges.push({ id: `${roleId}->${approvalId}`, from: roleId, to: approvalId, muted: !view.custom });
      cursor += height + ROW_GAP;
    }
    const groupHeight = cursor - ROW_GAP - groupTop;
    nodes.push({ kind: "COUNTRY", id: countryId, countryCode: rule.countryCode, ruleIndex, selection: { kind: "COUNTRY", ruleIndex },
      x: COLUMN_X.country, y: groupTop + groupHeight / 2 - 36, width: WIDTH.country, height: 72 });
    edges.push({ id: `trigger->${countryId}`, from: "trigger", to: countryId, muted: false });
    cursor += GROUP_GAP - ROW_GAP;
  });
  nodes.push({ kind: "ADD_COUNTRY", id: "add-country", selection: null, x: COLUMN_X.country, y: cursor, width: WIDTH.country, height: 44 });
  const height = cursor + 44 + 24;
  nodes.unshift({ kind: "TRIGGER", id: "trigger", selection: { kind: "WORKFLOW" },
    x: COLUMN_X.trigger, y: Math.max(24, (cursor - 24) / 2 - 36), width: WIDTH.trigger, height: 72 });
  return { nodes, edges, width: COLUMN_X.approval + WIDTH.approval + 32, height };
}

/** Short label for a level source; named users are looked up by the caller. */
export function levelSourceLabel(level: string, nameOf: (userId: string) => string | undefined): string {
  if (!level) return "Choose an approver";
  if (level.startsWith("user:")) return nameOf(level.slice(5)) ?? "Unavailable user";
  return approvalLevelLabels[level as keyof typeof approvalLevelLabels] ?? level;
}

export function isSameSelection(a: CanvasSelection | null, b: CanvasSelection | null): boolean {
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === "WORKFLOW") return true;
  if (a.kind === "COUNTRY" && b.kind === "COUNTRY") return a.ruleIndex === b.ruleIndex;
  return a.kind === "ROUTE" && b.kind === "ROUTE" && a.ruleIndex === b.ruleIndex && a.role === b.role;
}
