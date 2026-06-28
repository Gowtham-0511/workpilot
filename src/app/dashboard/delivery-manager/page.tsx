import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDMDashboardData } from "@/actions/dm";
import {
  FolderKanban,
  Users,
  Clock,
  UserPlus,
  CalendarRange,
  ShieldAlert,
  TrendingUp,
  Layers,
  ArrowRight,
  Zap,
} from "lucide-react";

import { cn } from "@/lib/utils";

const RING_R = 34;
const RING_C = 2 * Math.PI * RING_R;

function Ring({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background/40 p-4 text-center">
      <span className="font-clock text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <div className="relative flex size-20 items-center justify-center">
        <svg className="absolute size-full -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={RING_R}
            className="stroke-border"
            strokeWidth="6"
            fill="transparent"
          />
          <circle
            cx="40"
            cy="40"
            r={RING_R}
            className={className}
            strokeWidth="6"
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C * (1 - value / 100)}
          />
        </svg>
        <span className="font-display text-xl font-semibold tabular-nums text-foreground">
          {value}%
        </span>
      </div>
    </div>
  );
}

export default async function DeliveryManagerDashboard() {
  const user = await getCurrentUser();
  if (!user) return null;

  const dashboardRes = await getDMDashboardData(user.id);
  const metrics =
    dashboardRes.success && dashboardRes.data
      ? dashboardRes.data
      : {
          totalProjects: 0,
          activeProjects: 0,
          teamSize: 0,
          pendingTimesheets: 0,
          pendingResourceRequests: 0,
          employeesReleasing: 0,
          utilizationPercentage: 0,
          projectStatusOverview: [],
        };

  // Determine greeting based on current local time
  const hour = new Date().getHours();
  let greeting = "Good morning";
  if (hour >= 12 && hour < 17) {
    greeting = "Good afternoon";
  } else if (hour >= 17) {
    greeting = "Good evening";
  }

  // Project Health Mock Data/Calculations for display
  const timesheetCompliance = 92; // % submitted on time
  const billableHours = 640;
  const nonBillableHours = 120;
  const totalLoggedHours = billableHours + nonBillableHours;
  const billablePercent =
    totalLoggedHours > 0
      ? Math.round((billableHours / totalLoggedHours) * 100)
      : 0;

  const kpis = [
    {
      label: "My Projects",
      value: metrics.totalProjects,
      hint: `${metrics.activeProjects} active`,
      icon: FolderKanban,
    },
    {
      label: "Team Size",
      value: metrics.teamSize,
      hint: "Allocated",
      icon: Users,
    },
    {
      label: "Pending Timesheets",
      value: metrics.pendingTimesheets,
      hint: "Action required",
      icon: Clock,
      warn: true,
    },
    {
      label: "Resource Requests",
      value: metrics.pendingResourceRequests,
      hint: "Pending TMG",
      icon: UserPlus,
    },
    {
      label: "Upcoming Releases",
      value: metrics.employeesReleasing,
      hint: "Next 30 days",
      icon: CalendarRange,
    },
  ];

  const quickActions = [
    { label: "Approve Timesheets", href: "/dashboard/approvals" },
    {
      label: "Request Resources",
      href: "/dashboard/delivery-manager/resource-requests",
    },
    {
      label: "View Projects & Team",
      href: "/dashboard/delivery-manager/projects",
    },
    { label: "Project Reports", href: "/dashboard/delivery-manager/reports" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Delivery Management · Overview
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting}, {user.firstName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Monitor and manage your delivery teams, timesheets, and project
            operations.
          </p>
        </div>
        <div className="flex w-fit items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 font-clock text-xs font-medium tracking-[0.08em] text-primary shadow-sm">
          <Zap className="size-4 fill-primary/20 text-primary" />
          Sprint 4 active
        </div>
      </header>

      {/* KPI tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/30"
            >
              <div className="flex items-center justify-between">
                <span className="font-clock text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {kpi.label}
                </span>
                <Icon
                  className={cn(
                    "size-5",
                    kpi.warn ? "text-warning" : "text-primary"
                  )}
                />
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
                  {kpi.value}
                </span>
                <span
                  className={cn(
                    "text-xs",
                    kpi.warn ? "font-medium text-warning" : "text-muted-foreground"
                  )}
                >
                  {kpi.hint}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Project Health */}
        <div className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
            <TrendingUp className="size-5 text-primary" />
            Project health overview
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Ring
              label="Avg Utilization"
              value={metrics.utilizationPercentage}
              className="stroke-primary"
            />
            <Ring
              label="Timesheet Compliance"
              value={timesheetCompliance}
              className="stroke-success"
            />

            {/* Billable split */}
            <div className="flex flex-col justify-center rounded-xl border border-border bg-background/40 p-4">
              <span className="mb-3 text-center font-clock text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                Billable vs General
              </span>
              <div className="mb-2 flex h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-success"
                  style={{ width: `${billablePercent}%` }}
                  title="Billable hours"
                />
                <div
                  className="h-full bg-muted-foreground/30"
                  style={{ width: `${100 - billablePercent}%` }}
                  title="Non-billable hours"
                />
              </div>
              <div className="flex justify-between px-0.5 text-[10px] font-medium">
                <span className="text-success">
                  {billableHours}h · {billablePercent}%
                </span>
                <span className="text-muted-foreground">{nonBillableHours}h general</span>
              </div>
            </div>
          </div>

          {/* Allocation end-date heads-up */}
          <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-foreground">
                Upcoming allocation end dates
              </h4>
              <p className="text-xs text-muted-foreground">
                You have {metrics.employeesReleasing} project allocations ending
                within the next 30 days. Plan transitions or submit resource
                extension requests early.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
            <Layers className="size-5 text-primary" />
            Quick actions
          </h2>
          <div className="mt-5 space-y-2.5">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="group flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                {action.label}
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </Link>
            ))}
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
            <span className="font-clock uppercase tracking-[0.12em]">
              Last synced · just now
            </span>
          </div>
        </div>
      </div>

      {/* Project Status */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b border-border p-6 pb-4">
          <FolderKanban className="size-5 text-primary" />
          <h2 className="font-display text-lg font-semibold text-foreground">
            Project status overview
          </h2>
        </div>

        {metrics.projectStatusOverview.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-12 text-center">
            <FolderKanban className="size-7 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No projects currently assigned.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="px-6 py-3 font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                    Project
                  </th>
                  <th className="px-6 py-3 font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {metrics.projectStatusOverview.map((proj) => (
                  <tr key={proj.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-6 py-4 font-medium text-foreground">
                      {proj.name}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                          proj.status === "ACTIVE"
                            ? "border-success/30 bg-success/10 text-success"
                            : proj.status === "PLANNING"
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-border bg-muted text-muted-foreground"
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            proj.status === "ACTIVE"
                              ? "bg-success"
                              : proj.status === "PLANNING"
                              ? "bg-primary"
                              : "bg-muted-foreground/50"
                          )}
                        />
                        {proj.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/dashboard/delivery-manager/projects/${proj.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        View details &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
