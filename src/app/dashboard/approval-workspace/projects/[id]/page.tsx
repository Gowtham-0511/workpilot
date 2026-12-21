import { loadTaskCatalog } from "@/lib/tasks/service";
import { weekEndDay } from "@/lib/timesheets/calendar";
import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDMProjectDetails, getDMProjectTeam, getPendingApprovals, getDMOverdueTimesheets } from "@/actions/dm";
import { cn } from "@/lib/utils";
import AddProjectActivityButton from "@/components/AddProjectActivityButton";
import {
  Building2,
  Calendar,
  Layers,
  Users,
  Clock,
  ArrowLeft,
  AlertTriangle,
  FileClock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  CreditCard,
  Hash,
  UserCheck,
  Briefcase,
  Sparkles,
  Send,
  Check,
} from "lucide-react";

interface ProjectDetailsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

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

export default async function DMProjectDetailsPage({
  params,
  searchParams,
}: ProjectDetailsPageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { id } = await params;
  const { tab } = await searchParams;
  // Supported tabs: overview, team, timesheets, overdue
  const activeTab = tab === "team" || tab === "timesheets" || tab === "overdue" ? tab : "overview";

  // Each loader authorizes on its own, so they run together; the others'
  // results are only used once the project itself has been confirmed below.
  const [projectDetailsRes, tasks, teamRes, approvalsRes, overdueRes] = await Promise.all([
    getDMProjectDetails(id, user.id),
    loadTaskCatalog(true),
    getDMProjectTeam(id),
    getPendingApprovals(user.id, id),
    getDMOverdueTimesheets(user.id, id),
  ]);
  if (!projectDetailsRes.success || !projectDetailsRes.data) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-3xl border border-destructive/30 bg-destructive/10 p-10 text-center shadow-sm">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
          <AlertTriangle className="size-7" />
        </div>
        <h2 className="font-display text-lg font-bold text-foreground">
          Access Denied or Project Not Found
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
          You are either not authorized to view this project under your delivery manager profile, or the record does not exist.
        </p>
        <Link
          href="/dashboard/approval-workspace/projects"
          className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to My Projects</span>
        </Link>
      </div>
    );
  }

  const project = projectDetailsRes.data;
  const s = statusStyles(project.status);

  const team = teamRes.success && teamRes.data ? teamRes.data : [];

  const pendingTimesheets =
    approvalsRes.success && approvalsRes.data ? approvalsRes.data : [];
  const overdueTimesheets =
    overdueRes.success && overdueRes.data ? overdueRes.data : [];

  const tabs = [
    { id: "overview", name: "Overview & Scope", icon: Layers, count: 0 },
    { id: "team", name: "Team Allocations", icon: Users, count: team.length },
    {
      id: "timesheets",
      name: "Pending Timesheets",
      icon: Clock,
      count: pendingTimesheets.length,
      warn: pendingTimesheets.length > 0,
    },
    {
      id: "overdue",
      name: "Overdue Timesheets",
      icon: AlertTriangle,
      count: overdueTimesheets.length,
      destructive: overdueTimesheets.length > 0,
    },
  ];

  const totalAllocPercent = team.reduce(
    (sum, m) => sum + Number(m.allocationPercentage || 0),
    0
  );
  const avgAlloc = team.length > 0 ? Math.round(totalAllocPercent / team.length) : 0;

  return (
    <div className="space-y-7">
      {/* Back Navigation & Breadcrumb */}
      <div className="space-y-3">
        <Link
          href="/dashboard/approval-workspace/projects"
          className="group inline-flex items-center gap-1.5 font-clock text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to My Projects</span>
        </Link>

        {/* Project Header Instrument */}
        <header className="wp-rise flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between border-b border-border/80 pb-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span>Account</span>
              <span className="opacity-40">·</span>
              <span className="text-primary font-semibold">{project.client.clientCode}</span>
              <span className="opacity-40">·</span>
              <span>Project Workspace</span>
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 font-clock text-sm font-bold text-primary ring-1 ring-inset ring-primary/20">
                {project.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {project.name}
                </h1>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Building2 className="size-3.5" />
                  <span>{project.client.name}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-clock text-[0.62rem] font-semibold uppercase tracking-wider",
                s.badge
              )}
            >
              <span className={cn("size-1.5 rounded-full", s.dot)} />
              {project.status}
            </span>

            {pendingTimesheets.length > 0 && (
              <Link
                href="/dashboard/approvals"
                className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-3 py-1 font-clock text-[0.62rem] font-bold uppercase tracking-wider text-warning hover:bg-warning/15 transition-colors"
              >
                <Clock className="size-3" />
                <span>{pendingTimesheets.length} Pending</span>
              </Link>
            )}
          </div>
        </header>
      </div>

      {/* Tabs Bar */}
      <div className="wp-scroll flex gap-2 overflow-x-auto border-b border-border pb-px">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <Link
              key={t.id}
              href={`/dashboard/approval-workspace/projects/${id}?tab=${t.id}`}
              className={cn(
                "group flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 font-clock text-xs font-semibold uppercase tracking-wider transition-all",
                isActive
                  ? t.destructive
                    ? "border-destructive bg-destructive/5 text-destructive"
                    : "border-primary bg-primary/5 text-primary"
                  : "border-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "size-4 transition-colors",
                  isActive
                    ? t.destructive
                      ? "text-destructive"
                      : "text-primary"
                    : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              <span>{t.name}</span>
              {t.count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[0.62rem] font-bold tabular-nums",
                    t.destructive
                      ? "bg-destructive/20 text-destructive"
                      : t.warn
                      ? "bg-warning/20 text-warning"
                      : isActive
                      ? "bg-primary/20 text-primary"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {t.count}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {/* TAB 1: OVERVIEW & SCOPE */}
        {activeTab === "overview" && (
          <div className="wp-rise grid grid-cols-1 gap-6 lg:grid-cols-12" style={{ animationDelay: "100ms" }}>
            {/* Main Column */}
            <div className="space-y-6 lg:col-span-8">
              {/* Description Card */}
              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-2 border-b border-border/80 pb-3 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <Briefcase className="size-4 text-primary" />
                  <span>Project Objective & Overview</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-foreground/90">
                  {project.description || "No project description has been specified."}
                </p>
              </section>

              {/* WBS Scope & Activities */}
              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      Work Breakdown Structure (WBS)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Authorized billable & internal activities where team members log hours.
                    </p>
                  </div>
                  <AddProjectActivityButton projectId={project.id} tasks={tasks} />
                </div>

                {project.projectActivities.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center">
                    <Layers className="size-6 text-muted-foreground/60" />
                    <p className="text-xs text-muted-foreground">
                      No scope activities defined yet. Add an activity to enable timesheet logging for this project.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {project.projectActivities.map((act) => (
                      <div
                        key={act.id}
                        className="group flex flex-col justify-between rounded-2xl border border-border bg-background/50 p-4 transition-all duration-200 hover:border-primary/40 hover:bg-card hover:shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                            {act.name}
                          </h4>
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-wider text-primary">
                            Active Scope
                          </span>
                        </div>
                        {act.description && (
                          <p className="mt-2 text-[0.72rem] text-muted-foreground leading-relaxed line-clamp-2">
                            {act.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Sidebar Metadata Column */}
            <div className="space-y-6 lg:col-span-4">
              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <h3 className="border-b border-border/80 pb-3 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Project Specifications
                </h3>

                <dl className="mt-4 space-y-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground flex items-center gap-1.5">
                      <UserCheck className="size-3.5 text-muted-foreground" />
                      <span>Delivery Manager</span>
                    </dt>
                    <dd className="font-semibold text-foreground">
                      {project.deliveryManager?.displayName ?? "Unassigned"}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3.5">
                    <dt className="text-muted-foreground flex items-center gap-1.5">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      <span>Engagement Dates</span>
                    </dt>
                    <dd className="font-medium text-foreground text-right">
                      {new Date(project.startDate).toLocaleDateString(undefined, dateFmt)} →{" "}
                      {project.endDate
                        ? new Date(project.endDate).toLocaleDateString(undefined, dateFmt)
                        : "Ongoing"}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3.5">
                    <dt className="text-muted-foreground flex items-center gap-1.5">
                      <CreditCard className="size-3.5 text-muted-foreground" />
                      <span>Billing Model</span>
                    </dt>
                    <dd className="font-semibold text-primary">
                      {project.billingModel.name}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3.5">
                    <dt className="text-muted-foreground flex items-center gap-1.5">
                      <Hash className="size-3.5 text-muted-foreground" />
                      <span>Client Account Code</span>
                    </dt>
                    <dd className="font-clock text-xs font-bold text-foreground">
                      {project.client.clientCode}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Staffing Depth Quick Card */}
              <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center justify-between font-clock text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <span>Current Staffing Depth</span>
                  <span className="text-primary font-bold">{team.length} Members</span>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between font-clock text-xs">
                    <span className="text-muted-foreground">Average Allocation</span>
                    <span className="font-bold text-foreground">{avgAlloc}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="wp-grow h-full rounded-full bg-gradient-to-r from-primary to-chart-3"
                      style={{ width: `${Math.min(avgAlloc, 100)}%` }}
                    />
                  </div>
                </div>

                <Link
                  href={`/dashboard/approval-workspace/projects/${id}?tab=team`}
                  className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/20 py-2 font-clock text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Users className="size-3.5" />
                  <span>View All Team Members</span>
                </Link>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: TEAM ALLOCATIONS */}
        {activeTab === "team" && (
          <div className="wp-rise space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: "100ms" }}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-4">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Allocated Team Roster
                </h3>
                <p className="text-xs text-muted-foreground">
                  Resources assigned to this delivery account and their active capacity percentages.
                </p>
              </div>
              <span className="font-clock text-xs font-semibold text-primary">
                {team.length} Total Allocated
              </span>
            </div>

            {team.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <Users className="size-8 text-muted-foreground/40" />
                <h4 className="font-display text-sm font-semibold text-foreground">
                  No Team Members Allocated
                </h4>
                <p className="max-w-xs text-xs text-muted-foreground">
                  There are currently no active employee allocations tied to this project.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {team.map((member) => (
                  <div
                    key={member.id}
                    className="group relative flex flex-col justify-between rounded-2xl border border-border bg-background/50 p-5 transition-all duration-200 hover:border-primary/40 hover:bg-card hover:shadow-md"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-clock text-xs font-bold text-primary ring-1 ring-inset ring-primary/20">
                        {member.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                          {member.name}
                        </span>
                        <span className="block truncate text-xs font-medium text-primary">
                          {member.designation}
                        </span>
                        <span className="block truncate text-[0.7rem] text-muted-foreground">
                          {member.department}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-border/80 pt-3">
                      <div className="flex items-center justify-between font-clock text-[0.62rem] font-semibold uppercase tracking-wider">
                        <span className="text-muted-foreground">Capacity</span>
                        <span
                          className={cn(
                            "tabular-nums font-bold",
                            member.allocationPercentage > 100
                              ? "text-warning"
                              : "text-foreground"
                          )}
                        >
                          {member.allocationPercentage}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(member.allocationPercentage, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PENDING TIMESHEETS */}
        {activeTab === "timesheets" && (
          <div className="wp-rise space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: "100ms" }}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-4">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Pending Timesheet Queue
                </h3>
                <p className="text-xs text-muted-foreground">
                  Submitted weekly timesheet logs awaiting review and approval for this project.
                </p>
              </div>
              <Link
                href="/dashboard/approvals"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <span>Universal Approval Center</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {pendingTimesheets.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-success/10 text-success">
                  <CheckCircle2 className="size-6" />
                </div>
                <h4 className="font-display text-base font-bold text-foreground">
                  All Timesheets Cleared
                </h4>
                <p className="max-w-xs text-xs text-muted-foreground">
                  There are no pending timesheets requiring approval for this project at this time.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTimesheets.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-background/50 p-5 sm:flex-row sm:items-center hover:border-primary/40 hover:bg-card transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-warning/10 text-warning ring-1 ring-inset ring-warning/20">
                        <Clock className="size-4.5" />
                      </span>
                      <div>
                        <span className="block text-sm font-bold text-foreground">
                          {t.employeeName}
                        </span>
                        <span className="block text-xs font-medium text-muted-foreground">
                          {t.designation} · Week ending {weekEndDay(t.weekEnd).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      <div className="text-right">
                        <span className="block font-display text-lg font-bold tabular-nums text-foreground">
                          {t.totalHours} hrs
                        </span>
                        <span className="block font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                          Submitted Log
                        </span>
                      </div>

                      <Link
                        href="/dashboard/approvals"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all"
                      >
                        <span>Review</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: OVERDUE TIMESHEETS */}
        {activeTab === "overdue" && (
          <div className="wp-rise space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: "100ms" }}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-4">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Overdue Timesheets & Missing Submissions
                </h3>
                <p className="text-xs text-muted-foreground">
                  Unsubmitted timesheets from allocated members where the period end date has passed.
                </p>
              </div>
              <Link
                href="/dashboard/approval-workspace/approvals"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive hover:underline"
              >
                <span>Manage in Approvals Workspace</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {overdueTimesheets.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-success/10 text-success">
                  <CheckCircle2 className="size-6" />
                </div>
                <h4 className="font-display text-base font-bold text-foreground">
                  Zero Overdue Timesheets
                </h4>
                <p className="max-w-xs text-xs text-muted-foreground">
                  All team members allocated to this project have submitted their timesheets on schedule.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {overdueTimesheets.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-destructive/30 bg-background/50 p-5 sm:flex-row sm:items-center hover:border-destructive/60 hover:bg-card transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20">
                        <AlertTriangle className="size-4.5" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="block text-sm font-bold text-foreground">
                            {item.employeeName}
                          </span>
                          <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 font-clock text-[0.58rem] font-bold uppercase tracking-wider text-destructive">
                            {item.daysOverdue} Days Overdue
                          </span>
                        </div>
                        <span className="block text-xs font-medium text-muted-foreground">
                          {item.designation} · {item.department}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      <div className="text-right">
                        <span className="block font-display text-sm font-bold tabular-nums text-foreground">
                          {item.loggedHours} / {item.expectedHours} hrs
                        </span>
                        <span className="block font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                          Week ending {weekEndDay(item.weekEnd).toLocaleDateString()}
                        </span>
                      </div>

                      <Link
                        href="/dashboard/approval-workspace/approvals"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 font-clock text-xs font-bold uppercase tracking-wider text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground"
                      >
                        <Send className="size-3" />
                        <span>Send Reminder</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

