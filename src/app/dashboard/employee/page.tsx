import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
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
    <div className="relative size-48 shrink-0 sm:size-56">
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
          <span className="font-clock text-5xl font-semibold leading-none tabular-nums text-foreground [text-shadow:0_0_34px_color-mix(in_oklch,var(--primary),transparent_45%)]">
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
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        <span className={cn("size-1.5 rounded-full", dot)} />
        {label}
      </p>
      <p
        className={cn(
          "mt-2 font-clock text-2xl font-semibold tabular-nums",
          accent ?? "text-foreground"
        )}
      >
        {value}
      </p>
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
}: {
  href: string;
  icon: React.ElementType;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10"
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
      <span className="relative flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <ArrowUpRight className="size-4 text-muted-foreground/40 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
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
      className="group flex items-center justify-between rounded-xl border border-border bg-card/40 p-3 transition-colors hover:border-primary/30 hover:bg-accent/40"
    >
      <span className="flex items-center gap-3">
        <Icon className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />
        <span className="text-sm text-foreground">{label}</span>
      </span>
      {count > 0 ? (
        <span className="rounded-full bg-warning/15 px-2 py-0.5 font-clock text-[0.62rem] font-bold tabular-nums text-warning">
          {count}
        </span>
      ) : (
        <span className="font-clock text-[0.56rem] uppercase tracking-[0.16em] text-muted-foreground/60">
          Clear
        </span>
      )}
    </Link>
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

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default async function EmployeeDashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const result = await getEmployeeDashboard(user.id);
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
  const totalPending =
    data.pendingTimesheets + data.pendingLeaves + data.pendingExpenses;

  return (
    <div className="space-y-7">
      {/* Header — live readout + greeting */}
      <header
        className="wp-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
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

      </header>

      {/* Hero — weekly hours instrument */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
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
        <div className="relative flex flex-col items-center gap-8 lg:flex-row lg:items-center lg:gap-12">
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

            <div className="mt-5 grid grid-cols-3 gap-3">
              <StatReadout
                label="Allocated"
                value={`${data.weeklyHours}h`}
                dot="bg-muted-foreground/50"
              />
              <StatReadout
                label="Logged"
                value={`${data.loggedHours}h`}
                accent="text-primary"
                dot="bg-primary"
              />
              <StatReadout
                label="Remaining"
                value={`${Math.max(0, data.remainingHours)}h`}
                accent={
                  data.remainingHours > 0 ? "text-warning" : "text-success"
                }
                dot={data.remainingHours > 0 ? "bg-warning" : "bg-success"}
              />
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href="/dashboard/employee/timesheets"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30"
              >
                <Clock className="size-4" />
                {complete ? "Review timesheet" : "Open weekly timesheet"}
                <ArrowRight className="size-4" />
              </Link>
              <p className="font-clock text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground/70">
                Target from your country policy
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Projects + Pending */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Current projects */}
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6"
          style={{ animationDelay: "160ms" }}
        >
          <div className="mb-5 flex items-center justify-between">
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
            <ul className="space-y-4">
              {data.projectAllocations.map((project) => (
                <li key={project.id} className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {project.projectName}
                    </p>
                    <p className="truncate font-clock text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {project.clientName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${project.allocationPercentage}%` }}
                      />
                    </div>
                    <span className="w-9 text-right font-clock text-xs font-semibold tabular-nums text-primary">
                      {project.allocationPercentage}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : data.isBench ? (
            <div className="flex flex-col items-center py-7 text-center">
              <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-warning/12 text-warning">
                <Zap className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                You&apos;re on the bench
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Log training and internal activities this week.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center py-7 text-center">
              <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <FolderKanban className="size-5" />
              </span>
              <p className="text-sm text-muted-foreground">
                No projects allocated yet.
              </p>
            </div>
          )}
        </section>

        {/* Pending actions */}
        <section
          className="wp-rise rounded-3xl border border-border bg-card p-6"
          style={{ animationDelay: "220ms" }}
        >
          <div className="mb-5 flex items-center justify-between">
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
            <div className="space-y-2.5">
              <PendingRow
                href="/dashboard/employee/timesheets"
                icon={Clock}
                label="Timesheets to submit"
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
            <div className="flex flex-col items-center py-7 text-center">
              <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-success/12 text-success">
                <CheckCircle2 className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                You&apos;re all caught up.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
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
          />
          <QuickAction
            href="/dashboard/employee/leave"
            icon={CalendarDays}
            label="Apply leave"
          />

          <QuickAction
            href="/dashboard/employee/projects"
            icon={FolderKanban}
            label="View projects"
          />
        </div>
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
            {data.upcomingHolidays.map((holiday) => (
              <li
                key={holiday.id}
                className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
              >
                <span className="text-sm text-foreground">{holiday.name}</span>
                <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] tabular-nums text-muted-foreground">
                  {new Date(holiday.date).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
