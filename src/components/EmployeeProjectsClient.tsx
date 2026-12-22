"use client";

import React, { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  FolderKanban,
  Building2,
  UserCircle,
  Calendar,
  ClipboardList,
  Layers,
  Search,
  Zap,
} from "lucide-react";

export interface ProjectData {
  id: string;
  projectCode: string;
  name: string;
  description: string | null;
  clientName: string;
  reportingManagerName: string;
  role: string;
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
  allocationStatus: string;
  startDate: string;
  endDate: string | null;
}

interface EmployeeProjectsClientProps {
  projects: ProjectData[];
  allocations: AllocationData[];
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
}: EmployeeProjectsClientProps) {
  const [filterTab, setFilterTab] = useState<"ALL" | "ACTIVE" | "BENCH" | "OTHER">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const benchAllocations = useMemo(
    () => allocations.filter((a) => a.allocationStatus === "BENCH"),
    [allocations]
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
          1. SUMMARY
      ────────────────────────────────────────────────────────────────────────── */}
      <dl
        className="wp-rise grid grid-cols-3 gap-3"
        style={{ animationDelay: "100ms" }}
      >
        <div className="rounded-xl border border-border bg-card p-4">
          <dt className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <Layers className="size-3" />
            Projects
          </dt>
          <dd className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
            {projects.length}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <dt className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" />
            Active
          </dt>
          <dd className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
            {activeCount}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <dt className="flex items-center gap-1 font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <Zap className="size-3 text-warning" />
            Bench
          </dt>
          <dd className="mt-1 font-clock text-xl font-semibold tabular-nums text-foreground">
            {benchAllocations.length > 0 ? "Yes" : "No"}
          </dd>
        </div>
      </dl>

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
