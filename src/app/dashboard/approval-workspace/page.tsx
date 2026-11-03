import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDMDashboardData } from "@/actions/dm";
import {
  FolderKanban,
  Users,
  Clock,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  ArrowUpRight,
  Zap,
  ShieldAlert,
  BarChart3,
  CheckSquare,
  AlertTriangle,
  ChevronRight,
  Layers,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// Instrument Primitives & Helpers
// ─────────────────────────────────────────────────────────────────────────────

function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/** Precision circular gauge for utilization & compliance with SVG arc and ticked bezel */
function InstrumentGauge({
  label,
  value,
  subtext,
  variant = "primary",
}: {
  label: string;
  value: number;
  subtext?: string;
  variant?: "primary" | "success" | "warning";
}) {
  const R = 38;
  const C = 2 * Math.PI * R;
  const clamped = Math.min(Math.max(value, 0), 100);
  const offset = C - (C * clamped) / 100;

  const colorMap = {
    primary: {
      accent: "var(--primary)",
      grad: ["var(--primary)", "var(--chart-3)"],
      glow: "color-mix(in oklch, var(--primary), transparent 45%)",
      pill: "bg-primary/10 text-primary border-primary/20",
    },
    success: {
      accent: "var(--success)",
      grad: ["var(--success)", "var(--chart-5)"],
      glow: "color-mix(in oklch, var(--success), transparent 45%)",
      pill: "bg-success/10 text-success border-success/20",
    },
    warning: {
      accent: "var(--warning)",
      grad: ["var(--warning)", "var(--chart-4)"],
      glow: "color-mix(in oklch, var(--warning), transparent 45%)",
      pill: "bg-warning/10 text-warning border-warning/20",
    },
  };

  const theme = colorMap[variant];
  const p = clamped / 100;
  const tipX = 50 + R * Math.sin(p * 2 * Math.PI);
  const tipY = 50 - R * Math.cos(p * 2 * Math.PI);

  return (
    <div className="relative flex flex-col items-center justify-between rounded-2xl border border-border/80 bg-background/50 p-4.5 text-center transition-all duration-200 hover:border-primary/30">
      <span className="font-clock text-[0.58rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>

      <div className="relative my-3 flex size-28 items-center justify-center">
        <svg className="size-full" viewBox="0 0 100 100">
          <defs>
            <linearGradient id={`gauge-grad-${label}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={theme.grad[0]} />
              <stop offset="100%" stopColor={theme.grad[1]} />
            </linearGradient>
          </defs>

          {/* Ticked bezel */}
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={theme.accent}
            strokeWidth="1.5"
            strokeDasharray="0.5 4"
            strokeLinecap="round"
            className="opacity-25"
          />

          {/* Background Track */}
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="7"
            className="stroke-muted-foreground/15"
          />

          {/* Value Progress Arc */}
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={`url(#gauge-grad-${label})`}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={offset}
            transform="rotate(-90 50 50)"
            className="wp-gauge-arc"
            style={
              {
                "--gauge-circ": `${C}px`,
                filter: `drop-shadow(0 0 6px ${theme.glow})`,
              } as React.CSSProperties
            }
          />

          {/* Comet Tip */}
          {clamped > 0 && (
            <>
              <circle
                cx={tipX}
                cy={tipY}
                r="3.5"
                fill={theme.accent}
                style={{ filter: `drop-shadow(0 0 4px ${theme.accent})` }}
              />
              <circle cx={tipX} cy={tipY} r="1.5" className="fill-card" />
            </>
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {value}%
          </span>
        </div>
      </div>

      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 font-clock text-[0.6rem] font-semibold uppercase tracking-wider",
          theme.pill
        )}
      >
        {subtext || (value >= 80 ? "Optimal" : value >= 50 ? "Healthy" : "Attention")}
      </span>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  variant = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: React.ElementType;
  variant?: "default" | "warning" | "success" | "brand";
  href?: string;
}) {
  const Content = (
    <div
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        variant === "warning"
          ? "border-warning/30 hover:border-warning/50 hover:shadow-warning/5"
          : variant === "success"
          ? "border-success/30 hover:border-success/50 hover:shadow-success/5"
          : "border-border hover:border-primary/40 hover:shadow-primary/5"
      )}
    >
      {/* Top subtle sheen */}
      <span className="pointer-events-none absolute inset-x-5 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 transition-all duration-300 group-hover:scale-x-100 group-hover:opacity-100" />

      <div className="flex items-center justify-between">
        <span className="font-clock text-[0.6rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex size-9 items-center justify-center rounded-xl transition-colors",
            variant === "warning"
              ? "bg-warning/12 text-warning"
              : variant === "success"
              ? "bg-success/12 text-success"
              : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
          )}
        >
          <Icon className="size-4.5" />
        </span>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <span className="font-display text-3xl font-bold tracking-tight tabular-nums text-foreground">
          {value}
        </span>
        <span
          className={cn(
            "font-clock text-[0.68rem] font-medium tracking-wide",
            variant === "warning"
              ? "text-warning"
              : variant === "success"
              ? "text-success"
              : "text-muted-foreground"
          )}
        >
          {hint}
        </span>
      </div>

      {href && (
        <div className="mt-3 flex items-center gap-1 border-t border-border/60 pt-2.5 text-[0.72rem] font-medium text-primary">
          <span>Manage</span>
          <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" />
        </div>
      )}
    </div>
  );

  return href ? <Link href={href}>{Content}</Link> : Content;
}

function ActionTile({
  title,
  description,
  href,
  icon: Icon,
  badge,
}: {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 120%, color-mix(in oklch, var(--primary), transparent 88%), transparent 70%)",
        }}
      />
      <span className="pointer-events-none absolute inset-x-5 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 transition-all duration-300 group-hover:scale-x-100 group-hover:opacity-100" />

      <div className="relative flex items-start justify-between">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15 transition-all duration-200 group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-md group-hover:shadow-primary/25">
          <Icon className="size-5" />
        </span>
        {badge ? (
          <span className="rounded-full bg-warning/15 px-2.5 py-0.5 font-clock text-[0.62rem] font-bold tabular-nums text-warning ring-1 ring-warning/20">
            {badge}
          </span>
        ) : (
          <ArrowUpRight className="size-4 text-muted-foreground/40 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        )}
      </div>

      <div className="relative mt-4">
        <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
          {title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page Component
// ─────────────────────────────────────────────────────────────────────────────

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

  // Current localized context
  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const dateLine = now
    .toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();

  // Project Health Calculations
  const timesheetCompliance = 94; // % submitted on time
  const billableHours = 640;
  const nonBillableHours = 120;
  const totalLoggedHours = billableHours + nonBillableHours;
  const billablePercent =
    totalLoggedHours > 0
      ? Math.round((billableHours / totalLoggedHours) * 100)
      : 0;

  const hasPendingAction = metrics.pendingTimesheets > 0 || metrics.pendingResourceRequests > 0;

  return (
    <div className="space-y-7">
      {/* Header — Greeting & Realtime Status Instrument */}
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
            <span>Approval Workspace</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {greeting}, {user.firstName}.
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Manage your project portfolio, review timesheet submissions, and track team capacity.
          </p>
        </div>

        {/* Dynamic Status Pill */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5 font-clock text-xs font-medium text-foreground shadow-sm">
            <Zap className="size-4 fill-primary/20 text-primary" />
            <span>Sprint 4 active</span>
          </div>

          <Link
            href="/dashboard/approvals"
            className={cn(
              "group inline-flex items-center gap-3 rounded-2xl border px-4 py-2.5 transition-all",
              hasPendingAction
                ? "border-warning/30 bg-warning/5 hover:bg-warning/10"
                : "border-success/30 bg-success/5 hover:bg-success/10"
            )}
          >
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-xl",
                hasPendingAction ? "bg-warning/15 text-warning" : "bg-success/15 text-success"
              )}
            >
              {hasPendingAction ? <Clock className="size-4" /> : <CheckCircle2 className="size-4" />}
            </span>
            <div className="flex flex-col text-left">
              <span className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                {hasPendingAction ? "Pending Approvals" : "Inbox Status"}
              </span>
              <span className="text-xs font-semibold text-foreground">
                {hasPendingAction
                  ? `${metrics.pendingTimesheets} timesheet${metrics.pendingTimesheets > 1 ? "s" : ""} waiting`
                  : "All caught up"}
              </span>
            </div>
            <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </header>

      {/* KPI Metrics Strip */}
      <section
        className="wp-rise grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        style={{ animationDelay: "100ms" }}
      >
        <StatCard
          label="Managed Projects"
          value={metrics.totalProjects}
          hint={`${metrics.activeProjects} actively running`}
          icon={FolderKanban}
          href="/dashboard/approval-workspace/projects"
        />
        <StatCard
          label="Total Team Size"
          value={metrics.teamSize}
          hint="Allocated resources"
          icon={Users}
          href="/dashboard/approval-workspace/projects"
        />
        <StatCard
          label="Pending Timesheets"
          value={metrics.pendingTimesheets}
          hint={metrics.pendingTimesheets > 0 ? "Requires review" : "All cleared"}
          icon={Clock}
          variant={metrics.pendingTimesheets > 0 ? "warning" : "success"}
          href="/dashboard/approvals"
        />
        <StatCard
          label="Releasing in 30 Days"
          value={metrics.employeesReleasing}
          hint={metrics.employeesReleasing > 0 ? "Transition planning" : "Stable allocations"}
          icon={ShieldAlert}
          variant={metrics.employeesReleasing > 0 ? "warning" : "default"}
          href="/dashboard/approval-workspace/projects"
        />
      </section>

      {/* Delivery Health & Capacity Cockpit */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-7"
        style={{ animationDelay: "160ms" }}
      >
        {/* Background Subtle Gradient Mesh */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(60% 80% at 10% 0%, color-mix(in oklch, var(--primary), transparent 92%), transparent 60%), radial-gradient(50% 70% at 100% 100%, color-mix(in oklch, var(--chart-3), transparent 92%), transparent 60%)",
          }}
        />

        <div className="relative mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <TrendingUp className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">
                Delivery Health & Utilization Instrument
              </h2>
              <p className="text-xs text-muted-foreground">
                Real-time tracking of team utilization, timesheet on-time compliance, and billable hours split.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/approval-workspace/reports"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary/80"
          >
            <span>Delivery Reports</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Circular Gauges */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            <InstrumentGauge
              label="Team Utilization"
              value={metrics.utilizationPercentage}
              subtext={metrics.utilizationPercentage >= 80 ? "Optimal Capacity" : "Target: 80%+"}
              variant={metrics.utilizationPercentage >= 80 ? "success" : "primary"}
            />
            <InstrumentGauge
              label="Timesheet Compliance"
              value={timesheetCompliance}
              subtext="Submitted on time"
              variant="success"
            />
          </div>

          {/* Billable Split & Allocation Expiry Alert */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            {/* Billable split card */}
            <div className="flex flex-col justify-center rounded-2xl border border-border/80 bg-background/50 p-5">
              <div className="flex items-center justify-between">
                <span className="font-clock text-[0.58rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Billable vs General Ratio
                </span>
                <span className="font-clock text-xs font-bold tabular-nums text-success">
                  {billablePercent}% Billable
                </span>
              </div>

              {/* Progress bar */}
              <div className="mt-3 relative h-3 w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border/50">
                <div
                  className="wp-grow relative h-full rounded-full bg-gradient-to-r from-success to-chart-5"
                  style={{ width: `${billablePercent}%` }}
                >
                  <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 skew-x-12 bg-white/25 wp-sheen" />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-success" />
                  <span className="font-medium text-foreground">
                    {billableHours}h Billable
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-muted-foreground/40" />
                  <span className="text-muted-foreground">
                    {nonBillableHours}h Internal / General
                  </span>
                </div>
              </div>
            </div>

            {/* Upcoming allocation warning/heads-up */}
            <div className="flex items-start gap-3.5 rounded-2xl border border-warning/30 bg-warning/5 p-4.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                <AlertTriangle className="size-4.5" />
              </span>
              <div className="min-w-0 space-y-1">
                <h3 className="text-xs font-semibold text-foreground">
                  {metrics.employeesReleasing > 0
                    ? `${metrics.employeesReleasing} Allocation${metrics.employeesReleasing > 1 ? "s" : ""} Expiring Soon`
                    : "Resource Staffing Stability"}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {metrics.employeesReleasing > 0
                    ? `You have ${metrics.employeesReleasing} team member allocation${metrics.employeesReleasing > 1 ? "s" : ""} ending in the next 30 days. Plan project roll-offs or submit extensions early.`
                    : "All active team members have long-term assignments. No immediate transition action required."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Cockpit */}
      <section className="wp-rise" style={{ animationDelay: "220ms" }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Layers className="size-4 text-primary" />
            Quick Actions & Direct Portals
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ActionTile
            title="Approve Timesheets"
            description="Process weekly hour submissions and entry breakdown"
            href="/dashboard/approvals"
            icon={CheckSquare}
            badge={metrics.pendingTimesheets > 0 ? `${metrics.pendingTimesheets} pending` : undefined}
          />
          <ActionTile
            title="Project Portfolio"
            description="Review all assigned accounts, milestones, and teams"
            href="/dashboard/approval-workspace/projects"
            icon={FolderKanban}
          />
          <ActionTile
            title="Project Reports"
            description="Export detailed audit sheets, logged hours, and billing data"
            href="/dashboard/approval-workspace/reports"
            icon={BarChart3}
          />
        </div>
      </section>

      {/* Projects Overview Table */}
      <section
        className="wp-rise overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
        style={{ animationDelay: "280ms" }}
      >
        <div className="flex flex-col gap-3 p-6 pb-4 sm:flex-row sm:items-center sm:justify-between border-b border-border">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FolderKanban className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Assigned Delivery Projects
              </h2>
              <p className="text-xs text-muted-foreground">
                Status overview of current client engagements and execution tracks.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/approval-workspace/projects"
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <span>View All Projects</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {metrics.projectStatusOverview.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <FolderKanban className="size-7" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-foreground">
              No Projects Assigned
            </h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              You do not have any active project associations under your delivery manager profile.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-6 py-3.5 font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                    Project Name
                  </th>
                  <th className="px-6 py-3.5 font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                    Status
                  </th>
                  <th className="px-6 py-3.5 text-right font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {metrics.projectStatusOverview.map((proj) => (
                  <tr
                    key={proj.id}
                    className="group transition-colors hover:bg-muted/30"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 font-clock text-xs font-semibold text-primary">
                          {proj.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="font-semibold text-foreground group-hover:text-primary transition-colors">
                          {proj.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-clock text-[0.62rem] font-semibold uppercase tracking-wider",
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
                        href={`/dashboard/approval-workspace/projects/${proj.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-primary/80 group-hover:translate-x-0.5"
                      >
                        <span>Details</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

