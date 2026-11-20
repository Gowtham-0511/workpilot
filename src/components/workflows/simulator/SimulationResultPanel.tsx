"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CheckCircle2, PencilLine, UserX } from "lucide-react";
import { approvalLevelLabels, submitterRoleLabels } from "@/lib/workflows/rules";
import type { DetailedRoute } from "@/lib/workflows/routeResolver";
import { explainRouteBlock, type FixTarget, type RouteBlockExplanation } from "@/lib/workflows/routeExplain";
import { EXISTING_POLICY, type RouteSimulationState } from "./useRouteSimulation";

interface Props {
  sim: RouteSimulationState;
  countryName: (code: string) => string;
  onEditWorkflow?: () => void;
}

const FIX_LINKS: Record<Exclude<FixTarget, "WORKFLOW">, { href: string; label: string }> = {
  PROJECT: { href: "/dashboard/finance/projects", label: "Open Projects" },
  EMPLOYEE: { href: "/dashboard/admin/users", label: "Open Users" },
  ALLOCATION: { href: "/dashboard/finance/allocations", label: "Open Allocations" },
};

const MODE_TEXT = {
  ANY: "Any one of them can approve.",
  ALL: "All of them get it at once, and everyone must approve.",
  SEQUENTIAL: "Each person gets it after the one before has approved.",
} as const;

function originText(route: DetailedRoute, sim: RouteSimulationState, countryName: Props["countryName"]): string {
  const role = submitterRoleLabels[route.submitterRole];
  if (sim.policy === EXISTING_POLICY) return "Existing manager approval rules";
  const rule = route.ruleCountryCode ? `${countryName(route.ruleCountryCode)} rule` : "Workflow";
  if (route.origin === "ROLE_ROUTE") return `${rule} · "${role} submits" route`;
  if (route.origin === "DEFAULT_ROLE_ROUTE") return `Built-in ${role} route (no custom route set)`;
  return `${rule} · Team route`;
}

function FixList({ explanation, onEditWorkflow }: { explanation: RouteBlockExplanation; onEditWorkflow?: () => void }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-foreground">How to fix it</h4>
      <ol className="space-y-2">
        {explanation.fixes.map((fix) => (
          <li key={fix.text} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-xs">
            <span className="leading-relaxed text-foreground">{fix.text}</span>
            {fix.target === "WORKFLOW" ? (
              onEditWorkflow && (
                <button type="button" onClick={onEditWorkflow} className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline">
                  <PencilLine className="size-3.5" /> Edit workflow
                </button>
              )
            ) : (
              <Link href={FIX_LINKS[fix.target].href} className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline">
                {FIX_LINKS[fix.target].label} <ArrowUpRight className="size-3.5" />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function StepList({ route, sim }: { route: DetailedRoute; sim: RouteSimulationState }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-foreground">Approvers</h4>
      <ol className="space-y-1.5">
        {route.steps.map((step, index) => {
          const name = sim.nameOf(step.approverId) ?? "Unknown person";
          const role = approvalLevelLabels[step.source as keyof typeof approvalLevelLabels] ?? "Named approver";
          const inactive = sim.isInactive(step.approverId);
          return (
            <li key={`${step.source}-${step.approverId}`} className={`flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-xs ${inactive ? "border-destructive/40" : "border-border"}`}>
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-primary/10 font-mono font-semibold tabular-nums text-primary">
                {route.mode === "SEQUENTIAL" ? index + 1 : "•"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-foreground">{sim.mode === "WHAT_IF" ? role : name}</span>
                {sim.mode === "PEOPLE" && (
                  <span className="block truncate text-muted-foreground">{role}{sim.emailOf(step.approverId) ? ` · ${sim.emailOf(step.approverId)}` : ""}</span>
                )}
              </span>
              {inactive && <span className="inline-flex shrink-0 items-center gap-1 font-medium text-destructive"><UserX className="size-3.5" /> Inactive</span>}
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">{MODE_TEXT[route.mode]}</p>
    </div>
  );
}

function Banner({ ok, title, body }: { ok: boolean; title: string; body: string }) {
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-lg border p-3.5 ${ok ? "border-emerald-500/30 bg-emerald-500/10" : "border-destructive/30 bg-destructive/10"}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`} strokeWidth={2} />
      <div>
        <p className="text-xs font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

/** Right column of the simulator: who approves, or why it is blocked and how to fix it. */
export function SimulationResultPanel({ sim, countryName, onEditWorkflow }: Props) {
  const { outcome } = sim;
  if (!outcome) {
    return <Banner ok={false} title="Nothing to simulate" body="Choose a project and a person who submits time on it." />;
  }
  const submitter = sim.mode === "PEOPLE" ? sim.employee?.displayName : undefined;
  const facts: [string, string][] = [
    ["Submitting", sim.mode === "PEOPLE" ? `${submitter ?? "—"} (${submitterRoleLabels[outcome.status === "RESOLVED" ? outcome.route.submitterRole : outcome.error.detail.submitterRole]})` : submitterRoleLabels[sim.whatIf.role]],
    ["Country", sim.countryCode ? countryName(sim.countryCode) : "Not set (fallback rule)"],
    ["Workflow", sim.policyLabel],
  ];
  if (outcome.status === "BLOCKED") {
    const explanation = explainRouteBlock(outcome.error, {
      nameOf: sim.nameOf, countryName, employeeName: submitter, projectName: sim.mode === "PEOPLE" ? sim.project?.projectCode : undefined,
    });
    return (
      <div className="space-y-4">
        <Banner ok={false} title={`Blocked: ${explanation.title}`} body={explanation.reason} />
        <Facts facts={facts} />
        <FixList explanation={explanation} onEditWorkflow={sim.policy === EXISTING_POLICY ? undefined : onEditWorkflow} />
      </div>
    );
  }
  const inactive = outcome.route.approverIds.filter(sim.isInactive);
  return (
    <div className="space-y-4">
      {inactive.length ? (
        <Banner ok={false} title="Blocked: an approver is inactive"
          body={`${inactive.map((id) => sim.nameOf(id) ?? "An approver").join(", ")} can't approve, so submission will fail. Replace them on the project or in the workflow.`} />
      ) : (
        <Banner ok title="Route resolved" body={`${outcome.route.steps.length} approver${outcome.route.steps.length === 1 ? "" : "s"} will receive this timesheet.`} />
      )}
      <Facts facts={[...facts, ["Applied", originText(outcome.route, sim, countryName)]]} />
      <StepList route={outcome.route} sim={sim} />
    </div>
  );
}

function Facts({ facts }: { facts: [string, string][] }) {
  return (
    <dl className="divide-y divide-border rounded-lg border border-border bg-card text-xs">
      {facts.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
