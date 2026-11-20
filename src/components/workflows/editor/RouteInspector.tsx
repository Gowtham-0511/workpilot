"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import {
  approverChoices,
  approverLabels,
  defaultRoleRouteLabels,
  routeModeLabels,
  routeModes,
  submitterRoleLabels,
  usesCustomApprovers,
  type CountryRules,
  type RoutableSubmitterRole,
  type RouteMode,
  type SubmitterRole,
} from "@/lib/workflows/rules";
import { selfApprovalWarning } from "@/lib/workflows/canvasModel";
import { countryRuleAsRoute } from "@/lib/workflows/routeResolver";
import { LABEL_CLASS, SELECT_CLASS, segmentClass } from "../formStyles";
import { LevelListEditor } from "./LevelListEditor";

type Rule = CountryRules[number];

interface Props {
  rule: Rule;
  ruleIndex: number;
  role: SubmitterRole;
  countryLabel: string;
  approvers: { id: string; displayName: string; email: string }[];
  error?: string;
  onChange: (rule: Rule) => void;
}

function Warning({ text }: { text: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> <span>{text}</span>
    </p>
  );
}

function TeamRouteEditor({ rule, ruleIndex, approvers, error, onChange }: Omit<Props, "role" | "countryLabel">) {
  const custom = usesCustomApprovers(rule.approver);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={`team-approver-${ruleIndex}`} className={LABEL_CLASS}>Who approves</label>
        <select id={`team-approver-${ruleIndex}`} className={SELECT_CLASS} value={rule.approver}
          onChange={(event) => {
            const approver = event.target.value as Rule["approver"];
            const keepLevels = usesCustomApprovers(approver) ? (rule.levels?.length ? rule.levels : [""]) : [];
            onChange({ ...rule, approver, levels: keepLevels });
          }}>
          {approverChoices.map((choice) => <option key={choice} value={choice}>{approverLabels[choice]}</option>)}
        </select>
      </div>
      {custom && (
        <LevelListEditor idPrefix={`team-${ruleIndex}`} levels={rule.levels ?? []} approvers={approvers} ordered={rule.approver === "SEQUENTIAL"} error={error}
          onChange={(levels) => onChange({ ...rule, levels })} />
      )}
      {!custom && error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function RoleRouteEditor({ rule, ruleIndex, role, approvers, error, onChange }: Omit<Props, "countryLabel"> & { role: RoutableSubmitterRole }) {
  const route = rule.roleRoutes?.[role];
  const setRoute = (next: { mode: RouteMode; levels: string[] } | undefined) => {
    const roleRoutes: NonNullable<Rule["roleRoutes"]> = { ...(rule.roleRoutes ?? {}) };
    if (next) roleRoutes[role] = next;
    else delete roleRoutes[role];
    onChange({ ...rule, roleRoutes: Object.keys(roleRoutes).length ? roleRoutes : undefined });
  };
  const fallbackWarning = !route && (role === "OFFSHORE_LEAD" || role === "ONSITE_LEAD")
    ? selfApprovalWarning(role, countryRuleAsRoute(rule).levels) : null;
  const customWarning = route ? selfApprovalWarning(role, route.levels) : null;
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Route type" className="grid grid-cols-2 gap-1.5">
        <button type="button" role="radio" aria-checked={!route} className={segmentClass(!route)} onClick={() => setRoute(undefined)}>Default</button>
        <button type="button" role="radio" aria-checked={Boolean(route)} className={segmentClass(Boolean(route))}
          onClick={() => !route && setRoute({ mode: "ANY", levels: ["REPORTING_MANAGER"] })}>Custom route</button>
      </div>
      {!route && (
        <div className="space-y-2">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Without a custom route, a {submitterRoleLabels[role]}&apos;s own timesheet goes to: <strong className="font-medium text-foreground">{defaultRoleRouteLabels[role]}</strong>.
          </p>
          {fallbackWarning && <Warning text={`${fallbackWarning} Add a custom route so they go to someone else.`} />}
        </div>
      )}
      {route && (
        <>
          <div className="space-y-1.5">
            <label htmlFor={`mode-${ruleIndex}-${role}`} className={LABEL_CLASS}>How they approve</label>
            <select id={`mode-${ruleIndex}-${role}`} className={SELECT_CLASS} value={route.mode} onChange={(event) => setRoute({ ...route, mode: event.target.value as RouteMode })}>
              {routeModes.map((mode) => <option key={mode} value={mode}>{routeModeLabels[mode]}</option>)}
            </select>
          </div>
          <LevelListEditor idPrefix={`role-${ruleIndex}-${role}`} levels={route.levels} approvers={approvers} ordered={route.mode === "SEQUENTIAL"} error={error}
            onChange={(levels) => setRoute({ ...route, levels })} />
          {customWarning && <Warning text={`${customWarning} Remove the ${submitterRoleLabels[role]} from this route.`} />}
        </>
      )}
    </div>
  );
}

/** Edits who approves when a given role submits, within one country rule. */
export function RouteInspector(props: Props) {
  const { role, countryLabel } = props;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{countryLabel}</p>
        <h3 className="text-sm font-semibold text-foreground">
          {role === "TEAM_MEMBER" ? "When a Team Member submits" : `When a ${submitterRoleLabels[role]} submits their own timesheet`}
        </h3>
      </div>
      {role === "TEAM_MEMBER" ? <TeamRouteEditor {...props} /> : <RoleRouteEditor {...props} role={role} />}
    </div>
  );
}
