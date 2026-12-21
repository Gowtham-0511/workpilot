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
  TrendingUp,
  Clock,
  CheckCircle2,
  Search,
  Sparkles,
  Layers,
  ArrowUpRight,
  Briefcase,
  AlertTriangle,
} from "lucide-react";

function statusStyles(status: string) {
  switch (status) {
    case "ACTIVE":
      return {
        badge: "border-success/30 bg-success/10 text-success",
        dot: "bg-success",
        label: "Active Delivery",
      };
    case "PLANNING":
      return {
        badge: "border-primary/30 bg-primary/10 text-primary",
        dot: "bg-primary",
        label: "In Planning",
      };
    case "ON_HOLD":
      return {
        badge: "border-warning/30 bg-warning/10 text-warning",
        dot: "bg-warning",
        label: "On Hold",
      };
    default:
      return {
        badge: "border-border bg-muted text-muted-foreground",
        dot: "bg-muted-foreground/50",
        label: status,
      };
  }
}

const dateFmt: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };

function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export default async function DMProjectsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const projectsRes = await getDMProjects(user.id);
  const projects = projectsRes.success && projectsRes.data ? projectsRes.data : [];

  const activeCount = projects.filter((p) => p.status === "ACTIVE").length;
  const totalTeam = projects.reduce((sum, p) => sum + p.teamSize, 0);
  const totalPending = projects.reduce((sum, p) => sum + p.pendingTimesheets, 0);
  const avgOverallAllocation =
    projects.length > 0
      ? Math.round(projects.reduce((sum, p) => sum + p.avgAllocation, 0) / projects.length)
      : 0;

  const now = new Date();
  const dateLine = now
    .toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();

  const summary = [
    {
      label: "Total Projects",
      value: projects.length,
      hint: `${activeCount} active delivery`,
      icon: FolderKanban,
      variant: "default",
    },
    {
      label: "Allocated Staff",
      value: totalTeam,
      hint: "Across all accounts",
      icon: Users,
      variant: "default",
    },
    {
      label: "Avg Staffing Depth",
      value: `${avgOverallAllocation}%`,
      hint: "Target capacity 80%+",
      icon: TrendingUp,
      variant: avgOverallAllocation >= 80 ? "success" : "default",
    },
    {
      label: "Pending Approvals",
      value: totalPending,
      hint: totalPending > 0 ? "Review required" : "All clear",
      icon: FileClock,
      variant: totalPending > 0 ? "warning" : "success",
    },
  ];

  return (
    <div className="space-y-7">
      {/* Header */}
      <header
        className="wp-rise flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        style={{ animationDelay: "40ms" }}
      >
        <div>
          <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
            {dateLine}
            <span className="opacity-40">·</span>
            <span className="text-primary font-semibold">Week {isoWeek(now)}</span>
            <span className="opacity-40">·</span>
            <span>Portfolio</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            My Projects
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Manage assigned delivery engagements, track staffing depth, and oversee project timesheet queues.
          </p>
        </div>

        {totalPending > 0 && (
          <Link
            href="/dashboard/approvals"
            className="inline-flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/5 px-4 py-2.5 text-xs font-semibold text-warning transition-colors hover:bg-warning/10"
          >
            <Clock className="size-4" />
            <span>{totalPending} Timesheets to Approve</span>
            <ArrowRight className="size-3.5" />
          </Link>
        )}
      </header>

      {/* Summary KPI Strip */}
      {projects.length > 0 && (
        <section
          className="wp-rise grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          style={{ animationDelay: "100ms" }}
        >
          {summary.map((s) => {
            const Icon = s.icon;
            const isWarn = s.variant === "warning";
            const isSuccess = s.variant === "success";
            return (
              <div
                key={s.label}
                className={cn(
                  // Summary figures only: no hover effect, so they don't look clickable (DF_0049).
                  "relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-card p-5 shadow-sm",
                  isWarn ? "border-warning/30" : isSuccess ? "border-success/30" : "border-border"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-clock text-[0.6rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    {s.label}
                  </span>
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-xl transition-colors",
                      isWarn
                        ? "bg-warning/12 text-warning"
                        : isSuccess
                          ? "bg-success/12 text-success"
                          : "bg-primary/10 text-primary"
                    )}
                  >
                    <Icon className="size-4.5" />
                  </span>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-2">
                  <span className="font-display text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {s.value}
                  </span>
                  <span
                    className={cn(
                      "font-clock text-[0.68rem] font-medium tracking-wide",
                      isWarn ? "text-warning" : isSuccess ? "text-success" : "text-muted-foreground"
                    )}
                  >
                    {s.hint}
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Project Grid */}
      {projects.length === 0 ? (
        <div className="wp-rise flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-card p-14 text-center shadow-sm">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <FolderKanban className="size-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-foreground">
            No Projects Assigned
          </h3>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            You do not currently have any projects assigned. Contact your platform administrator or delivery head to assign accounts to your profile.
          </p>
        </div>
      ) : (
        <section
          className="wp-rise grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          style={{ animationDelay: "160ms" }}
        >
          {projects.map((proj) => {
            const s = statusStyles(proj.status);
            return (
              <article
                key={proj.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5"
              >
                {/* Background radial sheen on hover */}
                <span
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background:
                      "radial-gradient(120% 80% at 50% 120%, color-mix(in oklch, var(--primary), transparent 90%), transparent 70%)",
                  }}
                />
                {/* Top accent border line */}
                <span className="pointer-events-none absolute inset-x-6 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 transition-all duration-300 group-hover:scale-x-100 group-hover:opacity-100" />

                {/* Clicking anywhere on the card opens the workspace; keyboard users use the title link. */}
                <Link
                  href={`/dashboard/approval-workspace/projects/${proj.id}`}
                  aria-hidden
                  tabIndex={-1}
                  className="absolute inset-0 rounded-3xl"
                />

                <div className="pointer-events-none relative">
                  {/* Top card header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-clock text-xs font-bold text-primary ring-1 ring-inset ring-primary/15">
                        {proj.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-bold text-foreground group-hover:text-primary transition-colors">
                          {/* The whole card opens the project workspace (DF_0049). */}
                          <Link
                            href={`/dashboard/approval-workspace/projects/${proj.id}`}
                            className="pointer-events-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {proj.name}
                          </Link>
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <Building2 className="size-3.5 shrink-0" />
                          <span className="truncate">{proj.clientName}</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-clock text-[0.6rem] font-semibold uppercase tracking-wider",
                        s.badge
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", s.dot)} />
                      {proj.status}
                    </span>
                  </div>

                  {/* Allocation progress strip */}
                  <div className="mt-5 space-y-1.5">
                    <div className="flex items-center justify-between font-clock text-[0.58rem] font-semibold uppercase tracking-[0.14em]">
                      <span className="text-muted-foreground">Capacity / Allocation</span>
                      <span className="text-primary tabular-nums font-bold">
                        {proj.avgAllocation}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border/40">
                      <div
                        className="wp-grow h-full rounded-full bg-gradient-to-r from-primary to-chart-3"
                        style={{ width: `${Math.min(proj.avgAllocation, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Metadata spec grid */}
                  <dl className="mt-5 grid grid-cols-2 gap-3.5 border-t border-border/80 pt-4">
                    <div className="space-y-1">
                      <dt className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Timeline
                      </dt>
                      <dd className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        <span>
                          {new Date(proj.startDate).toLocaleDateString(undefined, dateFmt)} →{" "}
                          {proj.endDate
                            ? new Date(proj.endDate).toLocaleDateString(undefined, dateFmt)
                            : "Ongoing"}
                        </span>
                      </dd>
                    </div>

                    <div className="space-y-1">
                      <dt className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Team Allocated
                      </dt>
                      <dd className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <Users className="size-3.5 text-muted-foreground" />
                        <span className="tabular-nums">{proj.teamSize} member{proj.teamSize !== 1 ? "s" : ""}</span>
                      </dd>
                    </div>
                  </dl>

                  {/* Pending / Overdue timesheets pill */}
                  {proj.overdueTimesheets > 0 ? (
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=overdue`}
                      className="pointer-events-auto relative z-10 mt-4 flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15"
                    >
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="size-4 shrink-0" />
                        <span>{proj.overdueTimesheets} overdue timesheet{proj.overdueTimesheets > 1 ? "s" : ""}</span>
                      </div>
                      <span className="font-clock text-[0.6rem] uppercase tracking-wider underline">
                        Action
                      </span>
                    </Link>
                  ) : proj.pendingTimesheets > 0 ? (
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=timesheets`}
                      className="pointer-events-auto relative z-10 mt-4 flex items-center justify-between rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2 text-xs font-semibold text-warning transition-colors hover:bg-warning/15"
                    >
                      <div className="flex items-center gap-2">
                        <FileClock className="size-4 shrink-0" />
                        <span>{proj.pendingTimesheets} pending timesheet{proj.pendingTimesheets > 1 ? "s" : ""}</span>
                      </div>
                      <span className="font-clock text-[0.6rem] uppercase tracking-wider underline">
                        Review
                      </span>
                    </Link>
                  ) : (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="size-3.5 text-success" />
                      <span>Timesheet submissions up to date</span>
                    </div>
                  )}
                </div>

                {/* Actions bottom bar */}
                <div className="relative z-10 mt-6 space-y-2 border-t border-border/80 pt-4">
                  <Link
                    href={`/dashboard/approval-workspace/projects/${proj.id}`}
                    className="group/btn flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-md hover:shadow-primary/30"
                  >
                    <span>View Project Workspace</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover/btn:translate-x-1" />
                  </Link>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=team`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/20 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <Users className="size-3.5" />
                      <span>Team Roster</span>
                    </Link>
                    <Link
                      href={`/dashboard/approval-workspace/projects/${proj.id}?tab=timesheets`}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/20 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <FileClock className="size-3.5" />
                      <span>Timesheets</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

