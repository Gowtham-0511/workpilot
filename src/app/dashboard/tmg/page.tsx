import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getTMGDashboardData, getResourceRequests } from "@/actions/tmg";
import {
  Users,
  UserMinus,
  UserCheck,
  ClipboardList,
  FolderMinus,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  Eye,
  Gauge,
  Layers,
} from "lucide-react";

const TARGET_UTILIZATION = 85;

// Theme-aware accent tokens. Literal class strings so Tailwind can see them.
const ACCENTS = {
  sky: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  amber: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  emerald:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  violet:
    "bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:text-violet-400",
  rose: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
} as const;

export default async function TMGDashboardPage() {
  const [user, dashboardRes, requestsRes] = await Promise.all([
    getCurrentUser(),
    getTMGDashboardData(),
    getResourceRequests(),
  ]);

  const stats =
    dashboardRes.success && dashboardRes.data
      ? dashboardRes.data
      : {
          availableEmployees: 0,
          benchEmployees: 0,
          allocatedEmployees: 0,
          pendingRequests: 0,
          upcomingReleases: 0,
        };

  const requests =
    requestsRes.success && requestsRes.data ? requestsRes.data.slice(0, 4) : [];

  const isTMG = !!user?.userRoles.some(
    (ur) => ur.role.name.toLowerCase() === "tmg"
  );
  const isReadOnly = !isTMG;

  // --- Derived workforce deployment figures ---
  const totalHeadcount = stats.allocatedEmployees + stats.benchEmployees;
  const partiallyAvailable = Math.max(
    0,
    stats.availableEmployees - stats.benchEmployees
  );
  const fullyAllocated = Math.max(0, stats.allocatedEmployees - partiallyAvailable);
  const pct = (n: number) =>
    totalHeadcount > 0 ? (n / totalHeadcount) * 100 : 0;

  const deploymentRate = Math.round(pct(stats.allocatedEmployees));
  const benchRate = Math.round(pct(stats.benchEmployees));

  const segments = [
    {
      label: "Fully Allocated",
      value: fullyAllocated,
      bar: "bg-emerald-500",
      dot: "bg-emerald-500",
    },
    {
      label: "Partially Available",
      value: partiallyAvailable,
      bar: "bg-primary",
      dot: "bg-primary",
    },
    {
      label: "On Bench",
      value: stats.benchEmployees,
      bar: "bg-amber-500",
      dot: "bg-amber-500",
    },
  ];

  const cards = [
    {
      name: "Available",
      value: stats.availableEmployees,
      description: "Ready or partially allocated",
      icon: Users,
      accent: ACCENTS.sky,
      href: "/dashboard/tmg/bench",
    },
    {
      name: "On Bench",
      value: stats.benchEmployees,
      description: "0% active allocation",
      icon: UserMinus,
      accent: ACCENTS.amber,
      href: "/dashboard/tmg/bench",
    },
    {
      name: "Allocated",
      value: stats.allocatedEmployees,
      description: "Assigned to live projects",
      icon: UserCheck,
      accent: ACCENTS.emerald,
      href: "/dashboard/tmg/projects",
    },
    {
      name: "Open Requests",
      value: stats.pendingRequests,
      description: "Manager requisitions",
      icon: ClipboardList,
      accent: ACCENTS.violet,
      href: "/dashboard/tmg/requests",
    },
    {
      name: "Releasing Soon",
      value: stats.upcomingReleases,
      description: "Rolling off within 30 days",
      icon: FolderMinus,
      accent: ACCENTS.rose,
      href: "/dashboard/tmg/projects",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <header
        className="wp-rise flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
        style={{ animationDelay: "40ms" }}
      >
        <div>
          <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
            Talent Management
          </p>
          <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
              <Layers className="size-5" />
            </span>
            Resource Deployment
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Track bench health, balance utilization, and act on open requests
            across the active delivery floor.
          </p>
        </div>

        {isReadOnly ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            <Eye className="size-3.5" />
            View Only
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="size-3.5" />
            TMG Manager Access
          </span>
        )}
      </header>

      {/* Signature: Workforce Deployment */}
      <section
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7"
        style={{ animationDelay: "90ms" }}
        aria-label={`Workforce deployment: ${fullyAllocated} fully allocated, ${partiallyAvailable} partially available, ${stats.benchEmployees} on bench of ${totalHeadcount} total`}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
              <Gauge className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Workforce Deployment
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live split of {totalHeadcount} active{" "}
                {totalHeadcount === 1 ? "employee" : "employees"}
              </p>
            </div>
          </div>

          <div className="flex items-end gap-2">
            <span className="font-display text-4xl font-bold leading-none tracking-tight text-foreground tabular-nums">
              {deploymentRate}
              <span className="text-2xl text-muted-foreground">%</span>
            </span>
            <span className="pb-0.5 text-xs font-medium text-muted-foreground">
              deployment
              <br />
              rate
            </span>
          </div>
        </div>

        {/* Stacked capacity bar */}
        <div className="mt-6">
          {totalHeadcount > 0 ? (
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
              {segments.map((seg) =>
                seg.value > 0 ? (
                  <div
                    key={seg.label}
                    className={`${seg.bar} h-full transition-[width] duration-500`}
                    style={{ width: `${pct(seg.value)}%` }}
                  />
                ) : null
              )}
            </div>
          ) : (
            <div className="flex h-3.5 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
              No active workforce data
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {segments.map((seg) => (
              <div key={seg.label} className="flex items-center gap-2.5">
                <span className={`${seg.dot} mt-1 size-2.5 shrink-0 rounded-full`} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-muted-foreground">
                    {seg.label}
                  </p>
                  <p className="text-sm font-bold text-foreground tabular-nums">
                    {seg.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <div
        className="wp-rise grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        style={{ animationDelay: "140ms" }}
      >
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.name}
              href={card.href}
              className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {card.name}
                </span>
                <span
                  className={`flex size-8 items-center justify-center rounded-lg ring-1 ring-inset ${card.accent}`}
                >
                  <Icon className="size-4" />
                </span>
              </div>
              <span className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground tabular-nums">
                {card.value}
              </span>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                {card.description}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                View details
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Utilization + Requests */}
      <div
        className="wp-rise grid grid-cols-1 gap-6 lg:grid-cols-3"
        style={{ animationDelay: "190ms" }}
      >
        {/* Capacity & utilization */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <TrendingUp className="size-4.5 text-emerald-600 dark:text-emerald-400" />
            Capacity &amp; Utilization
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Deployment rates against the organization billable target.
          </p>

          <div className="mt-6 space-y-5">
            <Meter
              label="Target Billable Utilization"
              value={TARGET_UTILIZATION}
              tone="emerald"
            />
            <Meter
              label="Current Allocated Load"
              value={deploymentRate}
              tone="primary"
            />
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Bench Buffer
              </span>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-foreground tabular-nums">
                  {benchRate}%
                </span>
                <span className="text-[11px] text-muted-foreground">
                  of headcount
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Capacity Status
              </span>
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  className={`size-2 rounded-full ${
                    deploymentRate >= TARGET_UTILIZATION
                      ? "bg-emerald-500"
                      : deploymentRate >= 60
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`}
                />
                <span className="text-sm font-semibold text-foreground">
                  {deploymentRate >= TARGET_UTILIZATION
                    ? "Optimized"
                    : deploymentRate >= 60
                    ? "Balanced"
                    : "Underutilized"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Recent requests */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">
              Recent Requests
            </h3>
            <Link
              href="/dashboard/tmg/requests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View all
              <ArrowRight className="size-3" />
            </Link>
          </div>

          {requests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
              <ClipboardList className="mx-auto size-6 text-muted-foreground/60" />
              <p className="mt-2 text-xs text-muted-foreground">
                No open resource requests.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {requests.map((req) => (
                <li
                  key={req.id}
                  className="rounded-xl border border-border bg-muted/30 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {req.project.name}
                    </span>
                    <PriorityBadge priority={req.priority} />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Needs{" "}
                    <span className="font-medium text-foreground">
                      {req.quantity} {req.designation.name}
                      {req.quantity > 1 ? "s" : ""}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground/80">
                    Raised by {req.requestedBy.displayName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Meter({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "emerald" | "primary";
}) {
  const clamped = Math.min(100, Math.max(0, value));
  const fill = tone === "emerald" ? "bg-emerald-500" : "bg-primary";
  const text =
    tone === "emerald"
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-primary";
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
        <span className="text-muted-foreground">{label}</span>
        <span className={`${text} tabular-nums`}>{clamped}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`${fill} h-full rounded-full transition-[width] duration-500`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const styles: Record<string, string> = {
    HIGH: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
    MEDIUM:
      "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
    LOW: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  };
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ring-inset ${
        styles[priority] ?? styles.LOW
      }`}
    >
      {priority}
    </span>
  );
}
