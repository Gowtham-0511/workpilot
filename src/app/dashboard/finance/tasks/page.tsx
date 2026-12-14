import React from "react";
import Link from "next/link";
import TaskCatalogClient from "@/components/TaskCatalogClient";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadEnrichedTaskCatalog } from "@/lib/tasks/service";
import type { EnrichedTaskOption } from "@/lib/tasks/rules";
import {
  ListChecks,
  FolderKanban,
  Coins,
  Receipt,
  ArrowRight,
} from "lucide-react";

export const metadata = {
  title: "Task Catalog & Billing Governance | Finance | Chronos",
  description:
    "Enterprise task catalog management, timesheet billing classification, project default assignments, and audit governance.",
};

export default async function TasksPage() {
  await requireActionAccess("finance");

  const tasks = await loadEnrichedTaskCatalog();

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

      {/* ─── Interactive Task Catalog Workspace ─── */}
      <section className="wp-rise" style={{ animationDelay: "90ms" }}>
        <TaskCatalogClient initialTasks={serializedTasks} hideHeader={true} />
      </section>
    </div>
  );
}
