"use client";

import React from "react";
import { cn } from "@/lib/utils";
import {
  PieChart,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

interface AllocationData {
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

interface EmployeeAllocationsClientProps {
  allocations: AllocationData[];
  totalAllocation: number;
}

// Harmonious categorical palette (uniform lightness/chroma, varied hue).
// Fixed colors so chart segments stay distinguishable in light and dark.
const PALETTE = [
  "oklch(0.70 0.14 236)", // azure (brand)
  "oklch(0.72 0.12 195)", // teal
  "oklch(0.62 0.16 280)", // indigo
  "oklch(0.72 0.16 150)", // green
  "oklch(0.76 0.15 75)", // amber
  "oklch(0.66 0.18 18)", // rose
];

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
  const status =
    total === 100 ? "ok" : total > 100 ? "over" : "under";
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
          strokeWidth="22"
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
              strokeWidth="22"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={offset}
              transform="rotate(-90 100 100)"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-clock text-[0.58rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">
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
        <span className="mt-1 font-clock text-[0.58rem] uppercase tracking-[0.16em] text-muted-foreground/70">
          {status === "over"
            ? "over capacity"
            : status === "under"
              ? `${100 - total}% free`
              : "fully booked"}
        </span>
      </div>
    </div>
  );
}

export default function EmployeeAllocationsClient({
  allocations,
  totalAllocation,
}: EmployeeAllocationsClientProps) {
  if (allocations.length === 0) {
    return (
      <div className="wp-rise flex flex-col items-center rounded-3xl border border-border bg-card p-12 text-center">
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <PieChart className="size-7" />
        </span>
        <h3 className="font-display text-lg font-semibold text-foreground">
          No active allocations
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          You don&apos;t have any project allocations right now.
        </p>
      </div>
    );
  }

  // When assigned allocations exceed 100% (e.g. finance puts the employee on
  // two full-time projects), scale every share down proportionally so the
  // distribution always reads as 100%. Under-allocation is left as-is so the
  // "unallocated capacity" signal is preserved.
  const isScaled = totalAllocation > 100;
  const scale = isScaled ? 100 / totalAllocation : 1;
  const shareOf = (raw: number) => raw * scale;

  // Display total: 100 when scaled, otherwise the real (under-100) total.
  const displayTotal = Math.round(totalAllocation * scale);
  const isOver = displayTotal > 100;
  const isUnder = displayTotal < 100;
  const denom = Math.max(100, displayTotal);
  const segments = allocations.map((a, idx) => ({
    id: a.id,
    pct: shareOf(a.allocationPercentage),
    color: PALETTE[idx % PALETTE.length],
  }));

  return (
    <div className="space-y-6">
      {/* Distribution hero */}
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
          <DonutChart segments={segments} total={displayTotal} denom={denom} />

          <div className="w-full flex-1">
            <h2 className="font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Where your hours go
            </h2>

            <ul className="mt-4 space-y-3">
              {allocations.map((alloc, idx) => {
                const color = PALETTE[idx % PALETTE.length];
                const share = Math.round(shareOf(alloc.allocationPercentage));
                return (
                  <li key={alloc.id} className="flex items-center gap-3">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {alloc.projectName}
                    </span>
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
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
                    Unallocated
                  </span>
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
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
                "mt-5 flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                isUnder
                  ? "border-warning/30 bg-warning/5 text-warning"
                  : "border-success/30 bg-success/5 text-success"
              )}
            >
              {isUnder ? (
                <AlertTriangle className="size-4 shrink-0" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0" />
              )}
              <span>
                {isScaled
                  ? `You're assigned across ${allocations.length} projects totalling ${totalAllocation}% — the chart shows each project's relative share, scaled to a 100% week.`
                  : isUnder
                    ? `You have ${100 - displayTotal}% unallocated capacity. The remainder is typically logged as bench.`
                    : "Your week is fully allocated at 100%."}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Individual allocations */}
      <div className="grid gap-4 sm:grid-cols-2">
        {allocations.map((alloc, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          const isBench = alloc.allocationStatus === "BENCH";
          const share = Math.round(shareOf(alloc.allocationPercentage));
          return (
            <section
              key={alloc.id}
              className="wp-rise rounded-3xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
              style={{ animationDelay: `${180 + idx * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl font-clock text-sm font-bold"
                    style={{
                      backgroundColor: `color-mix(in oklch, ${color}, transparent 86%)`,
                      color,
                    }}
                  >
                    {isBench ? (
                      <TrendingUp className="size-5" />
                    ) : (
                      alloc.projectName.charAt(0)
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-semibold text-foreground">
                      {alloc.projectName}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {alloc.projectCode}
                      </span>
                      {isBench && (
                        <span className="rounded-full bg-warning/15 px-1.5 py-0.5 font-clock text-[0.52rem] font-bold uppercase tracking-[0.1em] text-warning">
                          Bench
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className="font-clock text-2xl font-semibold tabular-nums"
                    style={{ color }}
                  >
                    {share}%
                  </span>
                  {isScaled && (
                    <span className="block font-clock text-[0.55rem] uppercase tracking-[0.1em] text-muted-foreground">
                      of {alloc.allocationPercentage}% assigned
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, share)}%`,
                    backgroundColor: color,
                  }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between font-clock text-[0.6rem] uppercase tracking-[0.1em] text-muted-foreground">
                <span className="truncate">
                  Mgr: {alloc.reportingManagerName}
                </span>
                <span className="shrink-0 tabular-nums">
                  Since{" "}
                  {new Date(alloc.startDate).toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            </section>
          );
        })}
      </div>

      <p className="text-center font-clock text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground/60">
        Allocation shows where your weekly hours should be logged · target 100%
      </p>
    </div>
  );
}
