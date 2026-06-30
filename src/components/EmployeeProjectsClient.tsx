"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import {
  FolderKanban,
  Building2,
  UserCircle,
  ChevronDown,
  Calendar,
  ClipboardList,
  Layers,
  Gauge,
} from "lucide-react";

interface ProjectData {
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

interface EmployeeProjectsClientProps {
  projects: ProjectData[];
}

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

/** Compact allocation ring — the dashboard gauge motif, scaled down. */
function AllocationRing({ pct }: { pct: number }) {
  const R = 26;
  const C = 2 * Math.PI * R;
  const offset = C - (C * Math.min(pct, 100)) / 100;
  return (
    <div className="relative size-16 shrink-0">
      <svg viewBox="0 0 64 64" className="size-full">
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          strokeWidth="6"
          className="stroke-muted-foreground/15"
        />
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset}
          transform="rotate(-90 32 32)"
          className="wp-gauge-arc"
          style={{ "--gauge-circ": `${C}px` } as React.CSSProperties}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-clock text-sm font-semibold tabular-nums text-foreground">
        {pct}
        <span className="text-[0.6rem] text-muted-foreground">%</span>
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
        <p className="font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground/70">
          {label}
        </p>
        <p className="truncate text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function EmployeeProjectsClient({
  projects,
}: EmployeeProjectsClientProps) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (projects.length === 0) {
    return (
      <div className="wp-rise flex flex-col items-center rounded-3xl border border-border bg-card p-12 text-center">
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <FolderKanban className="size-7" />
        </span>
        <h3 className="font-display text-lg font-semibold text-foreground">
          No projects allocated
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          You&apos;re not allocated to any projects yet. Bench activity can be
          logged from your timesheet.
        </p>
      </div>
    );
  }

  const totalAllocation = projects.reduce(
    (sum, p) => sum + p.allocationPercentage,
    0
  );
  const activeCount = projects.filter((p) => p.status === "ACTIVE").length;
  const capacityPct = Math.min(100, totalAllocation);
  const overAllocated = totalAllocation > 100;

  return (
    <div className="space-y-6">
      {/* Capacity overview */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 100% 0%, color-mix(in oklch, var(--primary), transparent 90%), transparent 60%)",
          }}
        />
        <div className="relative grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              <Layers className="size-3" />
              Projects
            </p>
            <p className="mt-2 font-clock text-2xl font-semibold tabular-nums text-foreground">
              {projects.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" />
              Active
            </p>
            <p className="mt-2 font-clock text-2xl font-semibold tabular-nums text-foreground">
              {activeCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              <Gauge className="size-3" />
              Allocated
            </p>
            <p
              className={cn(
                "mt-2 font-clock text-2xl font-semibold tabular-nums",
                overAllocated ? "text-destructive" : "text-primary"
              )}
            >
              {totalAllocation}%
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700",
                  overAllocated ? "bg-destructive" : "bg-primary"
                )}
                style={{ width: `${capacityPct}%` }}
              />
            </div>
            <span className="font-clock text-[0.66rem] font-semibold tabular-nums text-muted-foreground">
              {totalAllocation}/100
            </span>
          </div>
          <p
            className={cn(
              "mt-2 font-clock text-[0.6rem] uppercase tracking-[0.14em]",
              overAllocated ? "text-destructive" : "text-muted-foreground/70"
            )}
          >
            {overAllocated
              ? "Over-allocated — your assignments exceed full capacity"
              : `Capacity used · ${100 - totalAllocation}% free`}
          </p>
        </div>
      </section>

      {/* Project grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {projects.map((project, i) => {
          const isOpen = expanded === project.id;
          return (
            <section
              key={project.id}
              className="wp-rise flex flex-col overflow-hidden rounded-3xl border border-border bg-card transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
              style={{ animationDelay: `${160 + i * 60}ms` }}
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
                <AllocationRing pct={project.allocationPercentage} />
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
                  label="Reporting Manager"
                  value={project.reportingManagerName}
                />
                <MetaItem
                  icon={Calendar}
                  label="Start Date"
                  value={formatDate(project.startDate)}
                />
              </div>

              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : project.id)}
                aria-expanded={isOpen}
                className="mt-auto flex items-center justify-center gap-1.5 border-t border-border py-3 font-clock text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:bg-accent/40 hover:text-primary"
              >
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-200",
                    isOpen && "rotate-180"
                  )}
                />
                {isOpen ? "Hide details" : "View details"}
              </button>

              {isOpen && (
                <div className="space-y-4 border-t border-border bg-muted/20 p-5 animate-in fade-in slide-in-from-top-1 duration-200">
                  {project.description && (
                    <div>
                      <p className="mb-1 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Description
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {project.description}
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="mb-1 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Duration
                      </p>
                      <p className="text-sm text-foreground">
                        {formatDate(project.startDate)}
                        {project.endDate
                          ? ` – ${formatDate(project.endDate)}`
                          : " – Ongoing"}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Allocation
                      </p>
                      <p className="text-sm text-foreground">
                        {project.allocationPercentage}% of your capacity
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
