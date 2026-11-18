import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadAllocationsWorkspaceData } from "@/lib/allocations/service";
import FinanceAllocationsTabs from "@/components/FinanceAllocationsTabs";
import {
  Scale,
  FolderKanban,
  Building2,
  Coins,
  ListChecks,
  GitBranch,
  ArrowRight,
  ShieldCheck,
  Users2,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

export const metadata = {
  title: "Project Allocations & Staffing Governance | Finance | WorkPilot",
  description:
    "Enterprise project staffing, delivery manager assignments, multi-project resource allocation, and team governance.",
};

export default async function FinanceAllocationsPage() {
  await requireActionAccess("finance");

  const { projects, employees, users, projectRoles, metrics } =
    await loadAllocationsWorkspaceData();

  return (
    <div className="space-y-8">
      {/* ─── Enterprise Signature Header ─── */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
              Finance · Project Allocations &amp; Staffing Governance
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <Scale className="size-5" />
              </span>
              Project Allocations
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Assign delivery managers and team members to projects, monitor resourcing capacity,
              and govern delivery team allocations.
            </p>
          </div>

          {/* Quick Cross-Module Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/finance/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <FolderKanban className="size-3.5 text-muted-foreground" />
              <span>Projects Portfolio</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/clients"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Building2 className="size-3.5 text-muted-foreground" />
              <span>Clients Directory</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/billing-rates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Coins className="size-3.5 text-muted-foreground" />
              <span>Billing Rates</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/workflows"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <GitBranch className="size-3.5 text-muted-foreground" />
              <span>Workflows</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/tasks"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <ListChecks className="size-3.5 text-muted-foreground" />
              <span>Task Catalog</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </header>

      {/* ─── 3-Panel Executive Telemetry Bar ─── */}
      <section
        aria-label="Project Staffing Telemetry"
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "80ms" }}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Project Staffing Coverage & Portfolio */}
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FolderKanban className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Project Staffing Coverage
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Active delivery projects with assigned staff
                  </p>
                </div>
              </div>
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {metrics.staffedProjectsCount}
                <span className="text-sm font-normal text-muted-foreground">
                  /{metrics.totalProjects}
                </span>
              </span>
            </div>

            {/* Coverage Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-medium">
                <span className="text-muted-foreground">
                  Projects Staffed Rate
                </span>
                <span className="font-mono text-foreground font-semibold">
                  {metrics.staffedCoveragePercent}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="bg-primary transition-all duration-500"
                  style={{ width: `${metrics.staffedCoveragePercent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Active Projects
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.totalProjects}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Staffed Projects
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.staffedProjectsCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Total Lines
                </p>
                <p className="font-mono font-semibold text-primary">
                  {metrics.totalAllocationsCount}
                </p>
              </div>
            </div>
          </div>

          {/* Panel 2: Delivery Resourcing Density */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Users2 className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Delivery Resourcing Density
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Personnel actively deployed to project delivery
                  </p>
                </div>
              </div>
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {metrics.totalUniqueStaffedMembers}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  Staff
                </span>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-medium">
                <span className="text-muted-foreground">
                  Multi-Project Staffing Rate
                </span>
                <span className="font-mono text-foreground font-semibold">
                  {metrics.totalUniqueStaffedMembers > 0
                    ? Math.round(
                        (metrics.multiProjectCount / metrics.totalUniqueStaffedMembers) * 100
                      )
                    : 0}
                  %
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="bg-indigo-500 transition-all duration-500"
                  style={{
                    width: `${
                      metrics.totalUniqueStaffedMembers > 0
                        ? Math.round(
                            (metrics.multiProjectCount / metrics.totalUniqueStaffedMembers) * 100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Dedicated (1 Proj)
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.singleProjectCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Cross-Project
                </p>
                <p className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {metrics.multiProjectCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Member Lines
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.totalAllocationsCount}
                </p>
              </div>
            </div>
          </div>

          {/* Panel 3: Project Staffing & Approver Governance */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Briefcase className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Project Staffing &amp; Approvers
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Delivery managers and leadership coverage
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {metrics.projectsWithDm}
                  <span className="text-sm font-normal text-muted-foreground">
                    /{metrics.totalProjects}
                  </span>
                </span>
                <p className="text-[10px] uppercase font-mono text-muted-foreground">
                  DM Coverage
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  {metrics.projectsNeedingDm > 0 ? (
                    <AlertTriangle className="size-3.5 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="size-3.5 text-emerald-500" />
                  )}
                  <span>Delivery Manager Status</span>
                </span>
                <span
                  className={`font-semibold ${
                    metrics.projectsNeedingDm > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {metrics.projectsNeedingDm > 0
                    ? `${metrics.projectsNeedingDm} Need Approver`
                    : "100% Assigned"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Delivery Managers are required for member allocation and timesheet sign-offs.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Active Projects
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.totalProjects} total
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Approver Coverage
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.dmCoveragePercent}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Allocations Client Component ─── */}
      <FinanceAllocationsTabs
        initialProjects={projects}
        initialEmployees={employees}
        users={users}
        projectRoles={projectRoles}
      />
    </div>
  );
}
