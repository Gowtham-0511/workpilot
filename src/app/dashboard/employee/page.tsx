import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
import { loadReportingManagerHistory } from "@/lib/users/service";
import { getEmployeeDashboard } from "@/actions/employee";
import {
  Clock,
  FolderKanban,
  CalendarDays,
  Receipt,
  Bell,
  ArrowRight,
  ArrowUpRight,
  Zap,
  CalendarCheck,
  CheckCircle2,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface ProjectAllocation {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  clientName: string;
  allocationPercentage: number;
}

interface Holiday {
  id: string;
  name: string;
  date: string;
}

interface DashboardData {
  employeeName: string;
  weeklyHours: number;
  workingHoursPerDay: number;
  loggedHours: number;
  remainingHours: number;
  timesheetStatus: string | null;
  projectAllocations: ProjectAllocation[];
  isBench: boolean;
  pendingTimesheets: number;
  pendingLeaves: number;
  pendingExpenses: number;
  unreadNotifications: number;
  upcomingHolidays: Holiday[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Instrument primitives
// ─────────────────────────────────────────────────────────────────────────────

/** The signature: a circular hours dial that draws itself on load. */
function HoursGauge({
  logged,
  expected,
  pct,
  complete,
}: {
  logged: number;
  expected: number;
  pct: number;
  complete: boolean;
}) {
  const R = 80;
  const C = 2 * Math.PI * R;
  const p = Math.min(pct, 100) / 100;
  const offset = C - C * p;
  const accent = complete ? "var(--success)" : "var(--primary)";
  const stops = complete
    ? ["var(--success)", "var(--chart-5)"]
    : ["var(--primary)", "var(--chart-3)"];
  // Comet-tip rides the leading edge of the arc (top start, clockwise).
  const tipX = 100 + R * Math.sin(p * 2 * Math.PI);
  const tipY = 100 - R * Math.cos(p * 2 * Math.PI);

  return (
    <div className="relative size-40 shrink-0 sm:size-48">
      <svg viewBox="0 0 200 200" className="size-full">
        <defs>
          <linearGradient id="wp-gauge-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={stops[0]} />
            <stop offset="100%" stopColor={stops[1]} />
          </linearGradient>
        </defs>

        {/* ticked bezel */}
        <circle
          cx="100"
          cy="100"
          r="94"
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
          strokeDasharray="0.75 6.1"
          strokeLinecap="round"
          className="opacity-30"
        />

        {/* track */}
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          strokeWidth="13"
          className="stroke-muted-foreground/12"
        />

        {/* progress arc */}
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          stroke="url(#wp-gauge-grad)"
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset}
          transform="rotate(-90 100 100)"
          className="wp-gauge-arc"
          style={
            {
              "--gauge-circ": `${C}px`,
              filter: `drop-shadow(0 0 7px color-mix(in oklch, ${accent}, transparent 45%))`,
            } as React.CSSProperties
          }
        />

        {/* glowing comet-tip the arc fills toward */}
        {pct > 0 && (
          <circle
            cx={tipX}
            cy={tipY}
            r="6.5"
            fill={accent}
            style={{ filter: `drop-shadow(0 0 6px ${accent})` }}
          />
        )}
        {pct > 0 && (
          <circle cx={tipX} cy={tipY} r="2.5" className="fill-card" />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-clock text-[0.58rem] font-medium uppercase tracking-[0.24em] text-muted-foreground">
          {complete ? "Complete" : "Logged"}
        </span>
        <span className="mt-0.5 flex items-baseline gap-0.5">
          <span className="font-clock text-4xl font-semibold leading-none tabular-nums text-foreground [text-shadow:0_0_34px_color-mix(in_oklch,var(--primary),transparent_45%)]">
            {logged}
          </span>
          <span className="font-clock text-base font-medium text-muted-foreground">
            h
          </span>
        </span>
        <span className="mt-1.5 font-clock text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
          of {expected} hrs
        </span>
        <span
          className={cn(
            "mt-2.5 rounded-full px-2.5 py-0.5 font-clock text-[0.66rem] font-semibold tabular-nums ring-1 ring-inset",
            complete
              ? "bg-success/12 text-success ring-success/20"
              : "bg-primary/10 text-primary ring-primary/20"
          )}
        >
          {pct}% of week
        </span>
      </div>
    </div>
  );
}

/** Three readouts grouped in one panel — divided, never nested cards. */
function StatReadout({
  label,
  value,
  accent,
  dot,
}: {
  label: string;
  value: React.ReactNode;
  accent?: string;
  dot: string;
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 font-clock text-[0.52rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        <span className={cn("size-1.5 rounded-full", dot)} />
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-clock text-xl font-semibold tabular-nums",
          accent ?? "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}

/** Linear breakdown of the week — logged fill against the remaining track. */
function WeekBar({ pct, complete }: { pct: number; complete: boolean }) {
  const accent = complete
    ? "from-success to-chart-5"
    : "from-primary to-chart-3";
  return (
    <div
      className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Weekly hours logged"
    >
      <div
        className={cn(
          "wp-grow relative h-full rounded-full bg-gradient-to-r",
          accent
        )}
        style={{ width: `${Math.max(pct, 2)}%` }}
      >
        {/* one-shot sheen sweep over the filled portion */}
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 skew-x-12 bg-white/25 wp-sheen" />
      </div>
      {/* quartile ticks */}
      {[25, 50, 75].map((t) => (
        <span
          key={t}
          className="absolute top-1/2 h-2.5 w-px -translate-y-1/2 bg-background/60"
          style={{ left: `${t}%` }}
        />
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: string | null }) {
  const map: Record<string, { label: string; cls: string }> = {
    DRAFT: { label: "Draft", cls: "bg-muted text-muted-foreground" },
    SUBMITTED: { label: "Submitted", cls: "bg-primary/12 text-primary" },
    APPROVED: { label: "Approved", cls: "bg-success/12 text-success" },
    REJECTED: { label: "Rejected", cls: "bg-destructive/12 text-destructive" },
    RETURNED: { label: "Returned", cls: "bg-warning/15 text-warning" },
    OVERDUE: { label: "Overdue", cls: "bg-destructive/12 text-destructive" },
  };
  const entry = status
    ? map[status] ?? { label: status, cls: "bg-muted text-muted-foreground" }
    : { label: "Not started", cls: "bg-muted text-muted-foreground" };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-clock text-[0.6rem] font-semibold uppercase tracking-[0.14em]",
        entry.cls
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {entry.label}
    </span>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  hint,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {/* azure sheen rises on hover */}
      <span
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 120%, color-mix(in oklch, var(--primary), transparent 86%), transparent 70%)",
        }}
      />
      {/* top accent line */}
      <span className="pointer-events-none absolute inset-x-5 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 transition-all duration-300 group-hover:scale-x-100 group-hover:opacity-100" />
      <span className="relative flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15 transition-all duration-200 group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-lg group-hover:shadow-primary/30">
        <Icon className="size-5" />
      </span>
      <span className="relative flex items-start justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-sm font-medium text-foreground">{label}</span>
          <span className="mt-0.5 text-xs text-muted-foreground">{hint}</span>
        </span>
        <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground/40 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </span>
    </Link>
  );
}

function PendingRow({
  href,
  icon: Icon,
  label,
  count,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between py-3 transition-colors first:pt-0 last:pb-0"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
          <Icon className="size-4" />
        </span>
        <span className="text-sm text-foreground transition-colors group-hover:text-primary">
          {label}
        </span>
      </span>
      <span className="flex items-center gap-2">
        {count > 0 ? (
          <span className="rounded-full bg-warning/15 px-2 py-0.5 font-clock text-[0.62rem] font-bold tabular-nums text-warning">
            {count}
          </span>
        ) : (
          <span className="font-clock text-[0.56rem] uppercase tracking-[0.16em] text-success">
            Clear
          </span>
        )}
        <ArrowRight className="size-3.5 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
      </span>
    </Link>
  );
}

function ProjectRow({ project }: { project: ProjectAllocation }) {
  return (
    <li className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-clock text-[0.6rem] font-semibold uppercase tracking-wide text-primary ring-1 ring-inset ring-primary/15">
        {project.projectCode.slice(0, 3)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {project.projectName}
        </p>
        <p className="truncate font-clock text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
          {project.clientName}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:w-24">
          <div
            className="wp-grow h-full rounded-full bg-gradient-to-r from-primary to-chart-3"
            style={{ width: `${project.allocationPercentage}%` }}
          />
        </div>
        <span className="w-9 text-right font-clock text-xs font-semibold tabular-nums text-primary">
          {project.allocationPercentage}%
        </span>
      </div>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function countdownLabel(target: Date, from: Date): string {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );
  const days = Math.round((b.getTime() - a.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `in ${days} days`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default async function EmployeeDashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [result, reportingHistory] = await Promise.all([
    getEmployeeDashboard(user.id),
    loadReportingManagerHistory(user.id).catch((error: unknown) => {
      console.error("Unable to load reporting manager history", error);
      return null;
    }),
  ]);
  const reportingDate = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });
  const data: DashboardData =
    result.success && result.data
      ? result.data
      : {
          employeeName: user.firstName,
          weeklyHours: 40,
          workingHoursPerDay: 8,
          loggedHours: 0,
          remainingHours: 40,
          timesheetStatus: null,
          projectAllocations: [],
          isBench: false,
          pendingTimesheets: 0,
          pendingLeaves: 0,
          pendingExpenses: 0,
          unreadNotifications: 0,
          upcomingHolidays: [],
        };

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

  const pct =
    data.weeklyHours > 0
      ? Math.min(100, Math.round((data.loggedHours / data.weeklyHours) * 100))
      : 0;
  const complete = data.remainingHours <= 0 && data.loggedHours > 0;
  const remaining = Math.max(0, data.remainingHours);

  // Only items that have a real destination + a rendered row are counted, so the
  // badge never claims work the page can't actually surface.
  const totalPending = data.pendingTimesheets + data.pendingLeaves;

  const totalAllocation = data.projectAllocations.reduce(
    (sum, p) => sum + p.allocationPercentage,
    0
  );

  return (
    <div className="space-y-7">
      {/* Header — greeting + glanceable status capsule */}
      <header
        className="wp-rise flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        style={{ animationDelay: "40ms" }}
      >
        <div>
          <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
            {dateLine}
            <span className="opacity-40">·</span>
            <span className="text-primary">Week {isoWeek(now)}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {greeting}, {data.employeeName}.
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Here&apos;s everything that needs you this week.
          </p>
        </div>

        <div
          className={cn(
            "inline-flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3",
            totalPending > 0
              ? "border-warning/25 bg-warning/5"
              : "border-success/25 bg-success/5"
          )}
        >
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-xl",
              totalPending > 0
                ? "bg-warning/15 text-warning"
                : "bg-success/15 text-success"
            )}
          >
            {totalPending > 0 ? (
              <Bell className="size-4" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
          </span>
          <div className="flex flex-col">
            <span className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {totalPending > 0 ? "Needs attention" : "Status"}
            </span>
            <span className="text-sm font-semibold text-foreground">
              {totalPending > 0
                ? `${totalPending} item${totalPending > 1 ? "s" : ""} waiting`
                : "All caught up"}
            </span>
          </div>
        </div>
      </header>

      {/* Hero — weekly hours instrument */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-lg shadow-primary/5 sm:p-6"
        style={{ animationDelay: "100ms" }}
      >
        {/* layered azure mesh */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(60% 90% at 12% 0%, color-mix(in oklch, var(--primary), transparent 88%), transparent 60%), radial-gradient(50% 80% at 100% 100%, color-mix(in oklch, var(--chart-3), transparent 90%), transparent 60%)",
          }}
        />
        {/* faint dot-grid texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.4]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklch, var(--muted-foreground), transparent 80%) 0.5px, transparent 0.5px)",
            backgroundSize: "16px 16px",
            maskImage:
              "radial-gradient(80% 80% at 70% 30%, black, transparent 75%)",
            WebkitMaskImage:
              "radial-gradient(80% 80% at 70% 30%, black, transparent 75%)",
          }}
        />
        <div className="relative flex flex-col items-center gap-6 lg:flex-row lg:items-center lg:gap-10">
          <HoursGauge
            logged={data.loggedHours}
            expected={data.weeklyHours}
            pct={pct}
            complete={complete}
          />

          <div className="w-full flex-1">
            <div className="flex items-center justify-between">
              <p className="font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                This Week
              </p>
              <StatusPill status={data.timesheetStatus} />
            </div>

            {/* inline stats, divider-separated — no boxes */}
            <div className="mt-4 flex items-center gap-4 sm:gap-6">
              <StatReadout
                label="Allocated"
                value={`${data.weeklyHours}h`}
                dot="bg-muted-foreground/50"
              />
              <span className="h-8 w-px bg-border" />
              <StatReadout
                label="Logged"
                value={`${data.loggedHours}h`}
                accent="text-primary"
                dot="bg-primary"
              />
              <span className="h-8 w-px bg-border" />
              <StatReadout
                label="Remaining"
                value={`${remaining}h`}
                accent={remaining > 0 ? "text-warning" : "text-success"}
                dot={remaining > 0 ? "bg-warning" : "bg-success"}
              />
            </div>

            <div className="mt-4">
              <WeekBar pct={pct} complete={complete} />
              <p className="mt-2 text-xs text-muted-foreground">
                {complete
                  ? "Week complete — every expected hour is logged."
                  : `${remaining}h left to reach your country-policy target of ${data.weeklyHours}h.`}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href="/dashboard/employee/timesheets"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <Clock className="size-4" />
                {complete ? "Review timesheet" : "Open weekly timesheet"}
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/dashboard/employee/leave"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/40 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <CalendarDays className="size-4" />
                Apply for leave
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Projects + Pending — asymmetric */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Current projects */}
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6 lg:col-span-7"
          style={{ animationDelay: "160ms" }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              <FolderKanban className="size-4 text-primary" />
              Current Projects
            </h2>
            <Link
              href="/dashboard/employee/projects"
              className="flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
            >
              View all <ArrowRight className="size-3" />
            </Link>
          </div>
          {data.projectAllocations.length > 0 ? (
            <>
              <ul className="divide-y divide-border">
                {data.projectAllocations.map((project) => (
                  <ProjectRow key={project.id} project={project} />
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                <span className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Total allocation
                </span>
                <span
                  className={cn(
                    "font-clock text-sm font-semibold tabular-nums",
                    totalAllocation > 100 ? "text-warning" : "text-foreground"
                  )}
                >
                  {totalAllocation}%
                </span>
              </div>
            </>
          ) : data.isBench ? (
            <div className="flex flex-col items-center py-9 text-center">
              <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-warning/12 text-warning ring-1 ring-inset ring-warning/15">
                <Zap className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                You&apos;re on the bench
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Log training and internal activities this week, then check back
                for your next allocation.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center py-9 text-center">
              <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <FolderKanban className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                No projects allocated yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Your allocations will appear here once a delivery manager assigns
                you to a project.
              </p>
            </div>
          )}
        </section>

        {/* Pending actions */}
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6 lg:col-span-5"
          style={{ animationDelay: "220ms" }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              <CheckCircle2 className="size-4 text-primary" />
              Needs Attention
            </h2>
            {totalPending > 0 && (
              <span className="rounded-full bg-warning/15 px-2 py-0.5 font-clock text-[0.62rem] font-bold tabular-nums text-warning">
                {totalPending}
              </span>
            )}
          </div>
          {totalPending > 0 ? (
            <div className="divide-y divide-border">
              <PendingRow
                href="/dashboard/employee/timesheets"
                icon={Clock}
                label="Overdue timesheets"
                count={data.pendingTimesheets}
              />
              <PendingRow
                href="/dashboard/employee/leave"
                icon={CalendarDays}
                label="Leave requests pending"
                count={data.pendingLeaves}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center py-9 text-center">
              <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-success/12 text-success ring-1 ring-inset ring-success/15">
                <CheckCircle2 className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                You&apos;re all caught up
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Nothing is waiting on you right now.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Quick actions */}
      <section className="wp-rise" style={{ animationDelay: "280ms" }}>
        <h2 className="mb-4 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <QuickAction
            href="/dashboard/employee/timesheets"
            icon={Clock}
            label="Fill timesheet"
            hint="Log this week's hours"
          />
          <QuickAction
            href="/dashboard/employee/leave"
            icon={CalendarDays}
            label="Apply leave"
            hint="Request time off"
          />
          <QuickAction
            href="/dashboard/employee/projects"
            icon={FolderKanban}
            label="Projects & Allocations"
            hint="Roles & capacity split"
          />
          <QuickAction
            href="/dashboard/employee/expenses"
            icon={Receipt}
            label="Expenses"
            hint="Manage claims"
          />
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-6" aria-labelledby="reporting-history">
        <h2 id="reporting-history" className="text-base font-semibold text-foreground">
          Reporting manager history
        </h2>
        {reportingHistory === null ? (
          <p className="mt-2 text-sm text-muted-foreground">Reporting manager history is temporarily unavailable.</p>
        ) : reportingHistory.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No reporting manager assignments are on record.</p>
        ) : (
          <>
            {!reportingHistory.some((assignment) => assignment.isActive) && (
              <p className="mt-2 text-sm text-muted-foreground">No current reporting manager assigned.</p>
            )}
            <ul className="mt-2 divide-y divide-border">
              {reportingHistory.map(({ id, manager, effectiveFrom, effectiveTo, isActive }) => (
                <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                  <span className="text-sm font-medium text-foreground">
                    {manager.displayName || manager.employeeCode}
                    {isActive && <span className="ml-2 text-xs font-normal text-primary">Current</span>}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    <time dateTime={effectiveFrom.toISOString()}>{reportingDate.format(effectiveFrom)}</time>
                    {effectiveTo ? (
                      <> to <time dateTime={effectiveTo.toISOString()}>{reportingDate.format(effectiveTo)}</time></>
                    ) : isActive ? " to present" : " (end date unavailable)"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Upcoming holidays */}
      {data.upcomingHolidays.length > 0 && (
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6"
          style={{ animationDelay: "340ms" }}
        >
          <h2 className="mb-4 flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            <CalendarCheck className="size-4 text-primary" />
            Upcoming Holidays
          </h2>
          <ul className="divide-y divide-border">
            {data.upcomingHolidays.map((holiday) => {
              const date = new Date(holiday.date);
              return (
                <li
                  key={holiday.id}
                  className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/8 ring-1 ring-inset ring-primary/12">
                    <span className="font-clock text-sm font-semibold leading-none tabular-nums text-primary">
                      {date.getDate()}
                    </span>
                    <span className="font-clock text-[0.5rem] uppercase tracking-[0.1em] text-muted-foreground">
                      {date.toLocaleDateString("en-US", { month: "short" })}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                    {holiday.name}
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] tabular-nums text-muted-foreground">
                      {date.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
                    <span className="font-clock text-[0.56rem] uppercase tracking-[0.1em] text-primary">
                      {countdownLabel(date, now)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
