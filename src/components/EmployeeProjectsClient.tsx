"use client";

import { roundSharesToWhole } from "@/lib/allocations/shares";

import React, { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  FolderKanban,
  Building2,
  UserCircle,
  Calendar,
  ClipboardList,
  Layers,
  Gauge,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Search,
  Zap,
  Info,
} from "lucide-react";

export interface ProjectData {
  id: string;
  projectCode: string;
  name: string;
  description: string | null;
  clientName: string;
  reportingManagerName: string;
  role: string;
  allocationPercentage: number;
  status: string;
  startDate: string;
  endDate: string | null;
}

export interface AllocationData {
  id: string;
  projectId: string | null;
  projectName: string;
  projectCode: string;
  reportingManagerName: string;
  allocationPercentage: number;
  allocationStatus: string;
  startDate: string;
  endDate: string | null;
}

interface EmployeeProjectsClientProps {
  projects: ProjectData[];
  allocations: AllocationData[];
  totalAllocation: number;
}

const PALETTE = [
  "oklch(0.70 0.14 236)", // azure (brand)
  "oklch(0.72 0.12 195)", // teal
  "oklch(0.62 0.16 280)", // indigo
  "oklch(0.72 0.16 150)", // green
  "oklch(0.76 0.15 75)",  // amber
  "oklch(0.66 0.18 18)",  // rose
];

function statusStyle(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-success/12 text-success";
    case "PLANNING":
      return "bg-primary/12 text-primary";
    case "ON_HOLD":
      return "bg-warning/15 text-warning";
    case "COMPLETED":
      return "bg-muted text-muted-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Donut chart showing capacity distribution */
function DonutChart({
  segments,
  total,
  denom,
}: {
  segments: { id: string; pct: number; color: string }[];
  total: number;
  denom: number;
}) {
  const R = 70;
  const C = 2 * Math.PI * R;
  const status = total === 100 ? "ok" : total > 100 ? "over" : "under";
  const centerColor =
    status === "ok"
      ? "text-success"
      : status === "over"
        ? "text-destructive"
        : "text-warning";

  return (
    <div className="relative size-48 shrink-0 sm:size-56">
      <svg viewBox="0 0 200 200" className="size-full">
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          strokeWidth="20"
          className="stroke-muted-foreground/12"
        />
        {segments.map((s, i) => {
          const f = s.pct / denom;
          const start =
            segments.slice(0, i).reduce((sum, x) => sum + x.pct, 0) / denom;
          const dash = Math.max(0, f * C - (segments.length > 1 ? 2 : 0));
          const offset = -start * C;
          return (
            <circle
              key={s.id}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth="20"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={offset}
              transform="rotate(-90 100 100)"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-clock text-[0.56rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          Allocated
        </span>
        <span
          className={cn(
            "font-clock text-4xl font-semibold leading-none tabular-nums",
            centerColor
          )}
        >
          {total}
          <span className="text-xl text-muted-foreground">%</span>
        </span>
        <span className="mt-1 font-clock text-[0.56rem] uppercase tracking-[0.16em] text-muted-foreground/70">
          {status === "over"
            ? "over capacity"
            : status === "under"
              ? `${100 - total}% unallocated`
              : "fully booked"}
        </span>
      </div>
    </div>
  );
}

/** Compact allocation gauge ring */
function AllocationRing({ pct, color }: { pct: number; color?: string }) {
  const R = 24;
  const C = 2 * Math.PI * R;
  const offset = C - (C * Math.min(pct, 100)) / 100;
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 60 60" className="size-full">
        <circle
          cx="30"
          cy="30"
          r={R}
          fill="none"
          strokeWidth="5"
          className="stroke-muted-foreground/15"
        />
        <circle
          cx="30"
          cy="30"
          r={R}
          fill="none"
          stroke={color || "var(--primary)"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset}
          transform="rotate(-90 30 30)"
          className="wp-gauge-arc"
          style={{ "--gauge-circ": `${C}px` } as React.CSSProperties}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-clock text-xs font-semibold tabular-nums text-foreground">
        {pct}
        <span className="text-[0.55rem] text-muted-foreground">%</span>
      </span>
    </div>
  );
}

function MetaItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70" />
      <div className="min-w-0">
        <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.12em] text-muted-foreground/70">
          {label}
        </p>
        <p className="truncate text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function EmployeeProjectsClient({
  projects,
  allocations,
  totalAllocation,
}: EmployeeProjectsClientProps) {
  const [filterTab, setFilterTab] = useState<"ALL" | "ACTIVE" | "BENCH" | "OTHER">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const benchAllocations = useMemo(
    () => allocations.filter((a) => a.allocationStatus === "BENCH"),
    [allocations]
  );
  const isBenchOnly = projects.length === 0 && benchAllocations.length > 0;

  // Chart data calculations
  const isScaled = totalAllocation > 100;
  const scale = isScaled ? 100 / totalAllocation : 1;
  const shareOf = (raw: number) => raw * scale;
  const displayTotal = Math.round(totalAllocation * scale);
  const isUnder = displayTotal < 100;
  const denom = Math.max(100, displayTotal);

  const chartSegments = useMemo(() => {
    if (allocations.length > 0) {
      return allocations.map((a, idx) => ({
        id: a.id,
        pct: shareOf(a.allocationPercentage),
        color: PALETTE[idx % PALETTE.length],
      }));
    }
    return projects.map((p, idx) => ({
      id: p.id,
      pct: shareOf(p.allocationPercentage),
      color: PALETTE[idx % PALETTE.length],
    }));
  }, [allocations, projects, scale]);

  // Whole-number shares that still add up to the displayed total (DF_0024).
  const roundedShares = useMemo(
    () => roundSharesToWhole(allocations.map((a) => a.allocationPercentage * scale)),
    [allocations, scale]
  );

  const activeCount = projects.filter((p) => p.status === "ACTIVE").length;

  // Filter projects by tab & search query
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (filterTab === "ACTIVE" && p.status !== "ACTIVE") return false;
      if (filterTab === "OTHER" && p.status === "ACTIVE") return false;
      if (filterTab === "BENCH") return false; // Handled separately in UI

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.projectCode.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.reportingManagerName.toLowerCase().includes(q)
      );
    });
  }, [projects, filterTab, searchQuery]);

  const showBenchCards =
    (filterTab === "ALL" || filterTab === "BENCH") && benchAllocations.length > 0;

  const hasAnyEngagements = projects.length > 0 || benchAllocations.length > 0;

  if (!hasAnyEngagements) {
    return (
      <div className="wp-rise flex flex-col items-center rounded-3xl border border-border bg-card p-12 text-center">
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <FolderKanban className="size-7" />
        </span>
        <h3 className="font-display text-lg font-semibold text-foreground">
          No projects or allocations assigned
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          You don&apos;t have any active project or bench allocations yet. Hours can still be logged on timesheets once assigned.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* ──────────────────────────────────────────────────────────────────────────
          1. CAPACITY DISTRIBUTION HERO
      ────────────────────────────────────────────────────────────────────────── */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 0% 0%, color-mix(in oklch, var(--primary), transparent 90%), transparent 60%)",
          }}
        />

        <div className="relative flex flex-col items-center gap-8 lg:flex-row lg:gap-12">
          {/* Donut graphic */}
          <DonutChart
            segments={chartSegments}
            total={displayTotal}
            denom={denom}
          />

          {/* Breakdown & stats */}
          <div className="w-full flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                Capacity Distribution
              </h2>
              <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-primary">
                Target 100%
              </span>
            </div>

            {/* Quick Metrics Row */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                <p className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <Gauge className="size-3" />
                  Assigned
                </p>
                <p
                  className={cn(
                    "mt-1 font-clock text-xl font-semibold tabular-nums",
                    totalAllocation > 100 ? "text-destructive" : "text-foreground"
                  )}
                >
                  {totalAllocation}%
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                <p className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <Layers className="size-3" />
                  Projects
                </p>
                <p className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
                  {projects.length}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                <p className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-success" />
                  Active
                </p>
                <p className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
                  {activeCount}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                <p className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <Zap className="size-3 text-warning" />
                  Bench
                </p>
                <p className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
                  {benchAllocations.reduce((sum, b) => sum + b.allocationPercentage, 0)}%
                </p>
              </div>
            </div>

            {/* List breakdown */}
            <ul className="mt-4 space-y-2.5">
              {allocations.map((alloc, idx) => {
                const color = PALETTE[idx % PALETTE.length];
                const share = roundedShares[idx] ?? 0;
                return (
                  <li key={alloc.id} className="flex items-center gap-3">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {alloc.projectName}
                      {alloc.allocationStatus === "BENCH" && (
                        <span className="ml-2 rounded-full bg-warning/15 px-1.5 py-0.2 font-clock text-[0.52rem] font-bold uppercase tracking-[0.1em] text-warning">
                          Bench
                        </span>
                      )}
                    </span>
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:w-28">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, share)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                    <span className="w-10 text-right font-clock text-sm font-semibold tabular-nums text-foreground">
                      {share}%
                    </span>
                  </li>
                );
              })}

              {isUnder && (
                <li className="flex items-center gap-3">
                  <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground/30" />
                  <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                    Unallocated Capacity
                  </span>
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:w-28">
                    <div
                      className="h-full rounded-full bg-muted-foreground/30"
                      style={{ width: `${100 - displayTotal}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-clock text-sm font-semibold tabular-nums text-muted-foreground">
                    {100 - displayTotal}%
                  </span>
                </li>
              )}
            </ul>

            {/* Capacity status note */}
            <div
              className={cn(
                "mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                totalAllocation > 100
                  ? "border-destructive/30 bg-destructive/5 text-destructive"
                  : isUnder
                    ? "border-warning/30 bg-warning/5 text-warning"
                    : "border-success/30 bg-success/5 text-success"
              )}
            >
              {totalAllocation > 100 ? (
                <AlertTriangle className="size-4 shrink-0" />
              ) : isUnder ? (
                <Info className="size-4 shrink-0" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0" />
              )}
              <span>
                {isScaled
                  ? `You're assigned across multiple engagements totalling ${totalAllocation}% — your assignments exceed standard 100% capacity.`
                  : isUnder
                    ? `You have ${100 - displayTotal}% unallocated capacity. Unassigned capacity can be logged as bench.`
                    : "Your capacity is fully allocated at 100%."}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ──────────────────────────────────────────────────────────────────────────
          2. ENGAGEMENTS & PROJECT CARDS LIST
      ────────────────────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        {/* Filter bar & Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterTab("ALL")}
              className={cn(
                "rounded-xl px-3 py-1.5 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                filterTab === "ALL"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              All Engagements ({projects.length + benchAllocations.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("ACTIVE")}
              className={cn(
                "rounded-xl px-3 py-1.5 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                filterTab === "ACTIVE"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              Active Projects ({activeCount})
            </button>
            {benchAllocations.length > 0 && (
              <button
                type="button"
                onClick={() => setFilterTab("BENCH")}
                className={cn(
                  "rounded-xl px-3 py-1.5 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                  filterTab === "BENCH"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                Bench ({benchAllocations.length})
              </button>
            )}
            {projects.length > activeCount && (
              <button
                type="button"
                onClick={() => setFilterTab("OTHER")}
                className={cn(
                  "rounded-xl px-3 py-1.5 font-clock text-[0.62rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                  filterTab === "OTHER"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                Other ({projects.length - activeCount})
              </button>
            )}
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, client, role..."
              className="w-full rounded-xl border border-border bg-card py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Bench Cards (if active and not filtered out) */}
        {showBenchCards && (
          <div className="space-y-3">
            {benchAllocations.map((bench, idx) => (
              <div
                key={bench.id}
                className="wp-rise relative overflow-hidden rounded-3xl border border-warning/30 bg-card p-5 shadow-sm"
                style={{ animationDelay: `${140 + idx * 40}ms` }}
              >
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "radial-gradient(45% 90% at 100% 0%, color-mix(in oklch, var(--warning), transparent 90%), transparent 60%)",
                  }}
                />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning/15 text-warning ring-1 ring-inset ring-warning/20">
                      <Zap className="size-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-warning/15 px-2 py-0.5 font-clock text-[0.54rem] font-bold uppercase tracking-[0.1em] text-warning">
                          Bench Allocation
                        </span>
                        <span className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                          {bench.projectCode}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-foreground">
                        Bench & Internal Activities
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Use this allocation for internal training, skill development, or bench activities on your timesheet.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        Reporting Line
                      </p>
                      <p className="text-xs font-medium text-foreground">
                        {bench.reportingManagerName}
                      </p>
                    </div>
                    <AllocationRing pct={bench.allocationPercentage} color="var(--warning)" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Project Cards Grid */}
        {filteredProjects.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredProjects.map((project, i) => {
              const color = PALETTE[i % PALETTE.length];

              return (
                <section
                  key={project.id}
                  className="wp-rise flex flex-col overflow-hidden rounded-3xl border border-border bg-card"
                  style={{ animationDelay: `${180 + i * 50}ms` }}
                >
                  <div className="flex items-start justify-between gap-4 p-5">
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.12em]",
                          statusStyle(project.status)
                        )}
                      >
                        <span className="size-1.5 rounded-full bg-current opacity-70" />
                        {project.status.replace("_", " ")}
                      </span>
                      <h3 className="mt-2.5 truncate font-display text-lg font-semibold text-foreground">
                        {project.name}
                      </h3>
                      <p className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                        {project.projectCode}
                      </p>
                    </div>
                    <AllocationRing pct={project.allocationPercentage} color={color} />
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-5 pb-5">
                    <MetaItem
                      icon={Building2}
                      label="Client"
                      value={project.clientName}
                    />
                    <MetaItem
                      icon={ClipboardList}
                      label="Role"
                      value={project.role}
                    />
                    <MetaItem
                      icon={UserCircle}
                      label="Timesheet Approver"
                      value={project.reportingManagerName}
                    />
                    <MetaItem
                      icon={Calendar}
                      label="Start Date"
                      value={formatDate(project.startDate)}
                    />
                  </div>
                </section>
              );
            })}
          </div>
        ) : filterTab !== "BENCH" ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No projects matched your search or filter.
          </div>
        ) : null}
      </div>
    </div>
  );
}
