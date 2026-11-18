import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadProjectsWorkspaceData } from "@/lib/projects/service";
import ProjectManagementClient from "@/components/ProjectManagementClient";
import {
  FolderKanban,
  Building2,
  Users2,
  Coins,
  ListChecks,
  ArrowRight,
  ShieldCheck,
  Scale,
  Sparkles,
  CheckCircle2,
  Briefcase,
  Users,
} from "lucide-react";

export const metadata = {
  title: "Project Management & Delivery Governance | Finance | WorkPilot",
  description:
    "Enterprise project directory, contractual billing classifications, client assignments, delivery managers, and task packages.",
};

export default async function FinanceProjectsPage() {
  await requireActionAccess("finance");

  const { projects, clients, tasks, deliveryManagers, metrics, workflowOptions } =
    await loadProjectsWorkspaceData();

  const totalProjects = metrics.totalProjects;
  const activeProjects = metrics.activeProjects;
  const activePercent =
    totalProjects > 0 ? Math.round((activeProjects / totalProjects) * 100) : 0;

  const tmCount = metrics.billingModelBreakdown.timeAndMaterial;
  const fpCount = metrics.billingModelBreakdown.fixedPrice;
  const internalCount = metrics.billingModelBreakdown.internal;

  const tmPercent =
    totalProjects > 0 ? Math.round((tmCount / totalProjects) * 100) : 0;
  const fpPercent =
    totalProjects > 0 ? Math.round((fpCount / totalProjects) * 100) : 0;
  const internalPercent =
    totalProjects > 0 ? Math.max(0, 100 - tmPercent - fpPercent) : 0;

  const dmCoveragePercent =
    totalProjects > 0
      ? Math.round(
          (metrics.projectsWithDeliveryManagerCount / totalProjects) * 100
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* ─── Enterprise Signature Header ─── */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
              Finance · Project Portfolio &amp; Delivery Governance
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <FolderKanban className="size-5" />
              </span>
              Project Management
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Manage project contracts, contractual billing classifications, client
              assignments, delivery managers, and task packages.
            </p>
          </div>

          {/* Quick Cross-Module Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/finance/clients"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Building2 className="size-3.5 text-muted-foreground" />
              <span>Clients Directory</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/allocations"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Users2 className="size-3.5 text-muted-foreground" />
              <span>Allocations &amp; Staffing</span>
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

      {/* ─── Executive Telemetry & Governance Overview ─── */}
      <section
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "90ms" }}
        aria-label="Project portfolio governance metrics"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Lifecycle & Status Breakdown */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                  <Briefcase className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Project Lifecycle &amp; Status
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Real-time operational distribution across project lifecycles.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {totalProjects}
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  {activePercent}% active
                </span>
              </div>
            </div>

            {/* Segmented bar */}
            <div className="mt-5 space-y-3">
              {totalProjects > 0 ? (
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-500"
                    style={{
                      width: `${Math.round(
                        (metrics.statusBreakdown.active / totalProjects) * 100
                      )}%`,
                    }}
                    title={`${metrics.statusBreakdown.active} Active`}
                  />
                  <div
                    className="h-full bg-sky-500 transition-[width] duration-500"
                    style={{
                      width: `${Math.round(
                        (metrics.statusBreakdown.planning / totalProjects) * 100
                      )}%`,
                    }}
                    title={`${metrics.statusBreakdown.planning} Planning`}
                  />
                  <div
                    className="h-full bg-violet-500 transition-[width] duration-500"
                    style={{
                      width: `${Math.round(
                        (metrics.statusBreakdown.completed / totalProjects) * 100
                      )}%`,
                    }}
                    title={`${metrics.statusBreakdown.completed} Completed`}
                  />
                  <div
                    className="h-full flex-1 bg-amber-500/60"
                    title={`${
                      metrics.statusBreakdown.draft +
                      metrics.statusBreakdown.onHold +
                      metrics.statusBreakdown.cancelled
                    } Other`}
                  />
                </div>
              ) : (
                <div className="flex h-3 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  No projects created
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span className="text-muted-foreground">Active:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {metrics.statusBreakdown.active}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-500" />
                  <span className="text-muted-foreground">Planning:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {metrics.statusBreakdown.planning}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-violet-500" />
                  <span className="text-muted-foreground">Done:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {metrics.statusBreakdown.completed}
                  </span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                <span>Enterprise Client Footprint</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {metrics.activeClientsCount} Clients Represented
                </span>
              </div>
            </div>
          </div>

          {/* Panel 2: Contractual Billing Classification */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 ring-1 ring-inset ring-sky-500/20 dark:text-sky-400">
                  <Scale className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Billing Model Classification
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Contractual revenue models enforced on timesheet bookings.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {tmPercent}
                  <span className="text-base text-muted-foreground">%</span>
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  T&amp;M model
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {totalProjects > 0 ? (
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-sky-500 transition-[width] duration-500"
                    style={{ width: `${tmPercent}%` }}
                    title={`${tmCount} Time & Material`}
                  />
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-500"
                    style={{ width: `${fpPercent}%` }}
                    title={`${fpCount} Fixed Price`}
                  />
                  <div
                    className="h-full bg-violet-500 transition-[width] duration-500"
                    style={{ width: `${internalPercent}%` }}
                    title={`${internalCount} Internal`}
                  />
                </div>
              ) : (
                <div className="flex h-3 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  No billing models assigned
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-500" />
                  <span className="text-muted-foreground">T&amp;M:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {tmCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" />
                  <span className="text-muted-foreground">Fixed:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {fpCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-violet-500" />
                  <span className="text-muted-foreground">Internal:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {internalCount}
                  </span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                <span>Task Catalog Mappings</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {metrics.totalTasksMapped} Active Project Activities
                </span>
              </div>
            </div>
          </div>

          {/* Panel 3: Staffing & Delivery Governance */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 ring-1 ring-inset ring-violet-500/20 dark:text-violet-400">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Staffing &amp; Delivery Health
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Leadership oversight and team resource mapping.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="font-semibold text-foreground">
                    Delivery Manager Coverage: {dmCoveragePercent}%
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    <strong className="font-semibold text-foreground tabular-nums">
                      {metrics.projectsWithDeliveryManagerCount}
                    </strong>{" "}
                    of {totalProjects} projects have an assigned Delivery Manager
                    governing reporting allocations.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <Users className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <div>
                  <span className="font-semibold text-foreground">
                    Active Staffed Resources: {metrics.totalStaffedMembers}
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Delivery resources currently mapped to active delivery
                    projects with time logging privileges.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Project Management Workspace ─── */}
      <section className="wp-rise" style={{ animationDelay: "140ms" }}>
        <ProjectManagementClient
          initialProjects={projects}
          clients={clients}
          tasks={tasks}
          deliveryManagers={deliveryManagers}
          workflowOptions={workflowOptions}
          metrics={metrics}
        />
      </section>
    </div>
  );
}
