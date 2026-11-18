import React from "react";
import Link from "next/link";
import TaskCatalogClient from "@/components/TaskCatalogClient";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import {
  loadEnrichedTaskCatalog,
  loadTaskCatalogMetrics,
} from "@/lib/tasks/service";
import type { EnrichedTaskOption } from "@/lib/tasks/rules";
import {
  ListChecks,
  Scale,
  ShieldCheck,
  FolderKanban,
  Coins,
  Receipt,
  ArrowRight,
  Sparkles,
  Layers,
  Clock,
  CheckCircle2,
} from "lucide-react";

export const metadata = {
  title: "Task Catalog & Billing Governance | Finance | WorkPilot",
  description:
    "Enterprise task catalog management, timesheet billing classification, project default assignments, and audit governance.",
};

export default async function TasksPage() {
  await requireActionAccess("finance");

  const [tasks, metrics] = await Promise.all([
    loadEnrichedTaskCatalog(),
    loadTaskCatalogMetrics(),
  ]);

  const serializedTasks: EnrichedTaskOption[] = tasks.map((task) => ({
    id: task.id,
    name: task.name,
    description: task.description,
    billingType: task.billingType,
    isDefault: task.isDefault,
    isActive: task.isActive,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    _count: {
      projectActivities: task._count.projectActivities,
    },
    projectActivities: task.projectActivities.map((pa) => ({
      id: pa.id,
      projectId: pa.projectId,
      project: {
        id: pa.project.id,
        name: pa.project.name,
        projectCode: pa.project.projectCode,
        status: pa.project.status,
      },
    })),
  }));

  const totalTasks = metrics.totalTasks;
  const billablePercent =
    totalTasks > 0 ? Math.round((metrics.billableTasks / totalTasks) * 100) : 0;
  const nonBillablePercent = totalTasks > 0 ? 100 - billablePercent : 0;
  const projectCoveragePercent =
    metrics.activeProjectsCount > 0
      ? Math.round(
          (metrics.projectsWithTasksCount / metrics.activeProjectsCount) * 100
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
              Finance · Timesheet &amp; Billing Governance
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <ListChecks className="size-5" />
              </span>
              Task Catalog &amp; Billing Governance
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Centralized enterprise task directory standardizing timesheet work
              items, enforcing billable vs non-billable classification, and
              provisioning default project packages.
            </p>
          </div>

          {/* Quick Cross-Module Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/finance/billing-rates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Coins className="size-3.5 text-muted-foreground" />
              <span>Billing Rates</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/billing"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Receipt className="size-3.5 text-muted-foreground" />
              <span>Billing Workspace</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <FolderKanban className="size-3.5 text-muted-foreground" />
              <span>Project Assignments</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Executive Telemetry & Governance Overview ─── */}
      <section
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "90ms" }}
        aria-label="Task catalog governance metrics"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Billing Classification Mix */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                  <Scale className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Billing Classification Mix
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Direct billing classification enforced on timesheet entries.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {billablePercent}
                  <span className="text-base text-muted-foreground">%</span>
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  billable
                </span>
              </div>
            </div>

            {/* Segmented bar */}
            <div className="mt-5 space-y-3">
              {totalTasks > 0 ? (
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-500"
                    style={{ width: `${billablePercent}%` }}
                    title={`${metrics.billableTasks} Billable Tasks`}
                  />
                  <div
                    className="h-full flex-1 bg-sky-500/70"
                    title={`${metrics.nonBillableTasks} Non-Billable Tasks`}
                  />
                </div>
              ) : (
                <div className="flex h-3 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  No tasks cataloged
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span className="text-muted-foreground">Billable:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {metrics.billableTasks}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-sky-500/70" />
                  <span className="text-muted-foreground">Non-billable:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {metrics.nonBillableTasks}
                  </span>
                </div>
              </div>

              {metrics.totalLoggedHours > 0 && (
                <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                  <Clock className="size-3.5 text-primary" />
                  <span>
                    <strong className="font-semibold text-foreground tabular-nums">
                      {metrics.totalLoggedHours.toLocaleString()}
                    </strong>{" "}
                    hours tracked across active timesheets
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Panel 2: Project Adoption Health */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                  <FolderKanban className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Project Adoption Health
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Standardized task deployment across active projects.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {projectCoveragePercent}
                  <span className="text-base text-muted-foreground">%</span>
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  coverage
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-[width] duration-500"
                  style={{ width: `${projectCoveragePercent}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Project Links
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums text-foreground">
                    {metrics.totalProjectAssignments}
                  </span>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Projects
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums text-foreground">
                    {metrics.projectsWithTasksCount} / {metrics.activeProjectsCount}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Panel 3: Governance Invariants & Audit */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 ring-1 ring-inset ring-violet-500/20 dark:text-violet-400">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Governance Rules
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Audit and compliance policies enforcing billing integrity.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="font-semibold text-foreground">
                    Classification Locking
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Timesheet lines strictly inherit task billing status on entry
                    to protect billing consistency.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                <div>
                  <span className="font-semibold text-foreground">
                    Project Default Packages
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    <strong className="font-semibold text-foreground tabular-nums">
                      {metrics.defaultTasks}
                    </strong>{" "}
                    tasks automatically seed into newly created delivery
                    projects.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <Layers className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <div>
                  <span className="font-semibold text-foreground">
                    Audit Log Attribution
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    <strong className="font-semibold text-foreground tabular-nums">
                      {metrics.auditEventsCount}
                    </strong>{" "}
                    logged task lifecycle mutations tracked with actor identity.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Task Catalog Workspace ─── */}
      <section className="wp-rise" style={{ animationDelay: "140ms" }}>
        <TaskCatalogClient initialTasks={serializedTasks} hideHeader={true} />
      </section>
    </div>
  );
}
