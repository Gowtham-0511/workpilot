import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDMProjects } from "@/actions/dm";
import { cn } from "@/lib/utils";
import {
  Building2,
  Calendar,
  Users,
  Percent,
  FileClock,
  ArrowRight,
  FolderKanban,
  UserPlus,
  BarChart3,
} from "lucide-react";

function statusStyles(status: string) {
  switch (status) {
    case "ACTIVE":
      return { badge: "border-success/30 bg-success/10 text-success", dot: "bg-success" };
    case "PLANNING":
      return { badge: "border-primary/30 bg-primary/10 text-primary", dot: "bg-primary" };
    default:
      return { badge: "border-border bg-muted text-muted-foreground", dot: "bg-muted-foreground/50" };
  }
}

const dateFmt: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };

export default async function DMProjectsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const projectsRes = await getDMProjects(user.id);
  const projects = projectsRes.success && projectsRes.data ? projectsRes.data : [];

  const activeCount = projects.filter((p) => p.status === "ACTIVE").length;
  const totalTeam = projects.reduce((sum, p) => sum + p.teamSize, 0);
  const totalPending = projects.reduce((sum, p) => sum + p.pendingTimesheets, 0);

  const summary = [
    { label: "Total Projects", value: projects.length, hint: `${activeCount} active`, icon: FolderKanban },
    { label: "Team Members", value: totalTeam, hint: "Across all projects", icon: Users },
    {
      label: "Pending Timesheets",
      value: totalPending,
      hint: totalPending > 0 ? "Action required" : "All clear",
      icon: FileClock,
      warn: totalPending > 0,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Delivery Management · Portfolio
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            My Projects
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Manage assigned delivery projects, request staffing resources, and monitor team
            performance metrics.
          </p>
        </div>
      </header>

      {/* Summary tiles */}
      {projects.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {summary.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.label}
                className="rounded-xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-clock text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                    {s.label}
                  </span>
                  <Icon className={cn("size-5", s.warn ? "text-warning" : "text-primary")} />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
                    {s.value}
                  </span>
                  <span
                    className={cn(
                      "text-xs",
                      s.warn ? "font-medium text-warning" : "text-muted-foreground"
                    )}
                  >
                    {s.hint}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Project grid / empty state */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <FolderKanban className="size-6 text-muted-foreground" />
          </div>
          <h3 className="font-display text-lg font-semibold text-foreground">
            No projects assigned
          </h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            You do not currently have any projects assigned. Contact your platform administrator
            to associate your profile with a project.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((proj) => {
            const s = statusStyles(proj.status);
            return (
              <article
                key={proj.id}
                className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-primary/30"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-semibold text-foreground">
                      {proj.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Building2 className="size-3.5 shrink-0" />
                      <span className="truncate">{proj.clientName}</span>
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.62rem] font-medium uppercase tracking-wide",
                      s.badge
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", s.dot)} />
                    {proj.status}
                  </span>
                </div>

                <div className="my-5 h-px bg-border" />

                {/* Metadata grid */}
                <dl className="grid grid-cols-2 gap-4">
                  {[
                    {
                      label: "Start Date",
                      icon: Calendar,
                      value: new Date(proj.startDate).toLocaleDateString(undefined, dateFmt),
                    },
                    {
                      label: "End Date",
                      icon: Calendar,
                      value: proj.endDate
                        ? new Date(proj.endDate).toLocaleDateString(undefined, dateFmt)
                        : "Ongoing",
                    },
                    { label: "Team Size", icon: Users, value: `${proj.teamSize} members` },
                    { label: "Avg Allocation", icon: Percent, value: `${proj.avgAllocation}%` },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <div key={m.label} className="space-y-1">
                        <dt className="font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                          {m.label}
                        </dt>
                        <dd className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <Icon className="size-3.5 text-muted-foreground" />
                          <span className="tabular-nums">{m.value}</span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                {/* Pending timesheets */}
                {proj.pendingTimesheets > 0 && (
                  <div className="mt-5 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs font-medium text-warning">
                    <FileClock className="size-4 shrink-0" />
                    {proj.pendingTimesheets} pending timesheet
                    {proj.pendingTimesheets > 1 ? "s" : ""} to approve
                  </div>
                )}

                {/* Actions */}
                <div className="mt-6 space-y-2">
                  <Link
                    href={`/dashboard/approval-workspace/projects/${proj.id}`}
                    className="group flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                  >
                    View Project Details
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=team`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/30 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <Users className="size-3.5" />
                      Team
                    </Link>
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=reports`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/30 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <BarChart3 className="size-3.5" />
                      Reports
                    </Link>
                    <Link
                      href={`/dashboard/approval-workspace/resource-requests?projectId=${proj.id}`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/30 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <UserPlus className="size-3.5" />
                      Staff
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
