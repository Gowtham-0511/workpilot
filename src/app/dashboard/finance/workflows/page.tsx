import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadWorkflowWorkspaceData } from "@/lib/workflows/service";
import ApprovalWorkflowsClient from "@/components/ApprovalWorkflowsClient";
import { ArrowUpRight, CheckCircle2, ShieldAlert } from "lucide-react";

export const metadata = {
  title: "Approval Workflows | Finance | WorkPilot",
  description:
    "Enterprise country-based timesheet approval routing, multi-tier governance, immutable audit versioning, and route simulation.",
};

export default async function ApprovalWorkflowsPage() {
  await requireActionAccess("finance");

  const { workflows, countries, simulationProjects, metrics, approvers } =
    await loadWorkflowWorkspaceData();

  const totalWorkflows = metrics.totalWorkflows;
  const activeWorkflows = metrics.activeWorkflows;
  const countryCoveragePercent =
    metrics.totalActiveCountriesCount > 0
      ? Math.round(
          (metrics.countriesCoveredCount / metrics.totalActiveCountriesCount) *
            100
        )
      : 0;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* ─── Page Header ─── */}
      <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Approval Workflows
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Define country-based timesheet approval matrices, publish immutable
            policy versions, and verify route resolution before assigning to
            projects.
          </p>
        </div>

        <nav
          aria-label="Related finance configuration"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground"
        >
          <Link
            href="/dashboard/finance/projects"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <span>Projects</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
          </Link>
          <Link
            href="/dashboard/finance/allocations"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <span>Allocations</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
          </Link>
          <Link
            href="/dashboard/finance/billing-rates"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <span>Billing Rates</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
          </Link>
          <Link
            href="/dashboard/finance/tasks"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <span>Task Catalog</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
          </Link>
        </nav>
      </header>

      {/* ─── Operational Governance Ledger Strip ─── */}
      <section
        aria-label="Workflow governance summary"
        className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        {/* Metric 1: Active Matrices */}
        <div className="flex flex-col justify-between gap-2.5 p-4 sm:border-b sm:border-r sm:border-border lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-4">
          <span className="text-xs font-medium text-muted-foreground">
            Active workflows
          </span>
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-semibold tracking-tight text-foreground">
              {activeWorkflows}
            </span>
            <span className="text-sm text-muted-foreground">
              / {totalWorkflows}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="font-mono tabular-nums">
              {metrics.totalPublishedVersions} published ver.
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-mono tabular-nums">
              {metrics.inactiveWorkflows} inactive
            </span>
          </div>
        </div>

        {/* Metric 2: Country Coverage */}
        <div className="flex flex-col justify-between gap-2.5 p-4 sm:border-b sm:border-border lg:border-b-0 lg:px-5 lg:py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Country rule coverage
            </span>
            <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
              {countryCoveragePercent}%
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-semibold tracking-tight text-foreground">
              {metrics.countriesCoveredCount}
            </span>
            <span className="text-sm text-muted-foreground">
              / {metrics.totalActiveCountriesCount} countries
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs text-muted-foreground tabular-nums">
            <span>PM {metrics.approverBreakdown.pmOnly}</span>
            <span>DM {metrics.approverBreakdown.dmOnly}</span>
            <span>Either {metrics.approverBreakdown.eitherManager}</span>
            <span>Both {metrics.approverBreakdown.bothManagers}</span>
          </div>
        </div>

        {/* Metric 3: Portfolio Footprint */}
        <div className="flex flex-col justify-between gap-2.5 p-4 sm:border-r sm:border-border lg:border-r-0 lg:px-5 lg:py-4">
          <span className="text-xs font-medium text-muted-foreground">
            Portfolio binding
          </span>
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-semibold tracking-tight text-foreground">
              {metrics.boundActiveProjects}
            </span>
            <span className="text-sm text-muted-foreground">
              active project{metrics.boundActiveProjects === 1 ? "" : "s"}
            </span>
          </div>
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {metrics.boundActiveAllocations} active allocation
            {metrics.boundActiveAllocations === 1 ? "" : "s"} bound
          </p>
        </div>

        {/* Metric 4: Policy Invariants */}
        <div className="flex flex-col justify-between gap-2.5 p-4 lg:px-5 lg:py-4">
          <span className="text-xs font-medium text-muted-foreground">
            Governance controls
          </span>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CheckCircle2
                  className="size-3.5 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={2}
                />
                <span>Version snapshots</span>
              </span>
              <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Immutable
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <ShieldAlert
                  className="size-3.5 text-amber-600 dark:text-amber-400"
                  strokeWidth={2}
                />
                <span>Self-approval</span>
              </span>
              <span className="font-mono text-xs font-medium text-amber-700 dark:text-amber-400">
                Blocked
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Submitted timesheets retain their original rule snapshot.
          </p>
        </div>
      </section>

      {/* ─── Interactive Workspace ─── */}
      <ApprovalWorkflowsClient
        workflows={workflows}
        countries={countries}
        simulationProjects={simulationProjects}
        metrics={metrics}
        approvers={approvers}
      />
    </div>
  );
}
