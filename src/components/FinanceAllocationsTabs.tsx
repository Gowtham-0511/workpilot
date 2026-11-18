"use client";

import React, { useState, useMemo } from "react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import FinanceProjectAllocationsClient from "./FinanceProjectAllocationsClient";
import {
  FolderKanban,
  Search,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  Layers,
  Sparkles,
  Download,
  LayoutGrid,
  Table as TableIcon,
  X,
  Users,
} from "lucide-react";
import { Button } from "./ui/button";

type ProjectFilterOption =
  | "all"
  | "needs-dm"
  | "multi-project"
  | "staffed"
  | "unstaffed";

interface UserOption {
  id: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  employeeCode?: string;
}

interface ProjectRoleOption {
  id: string;
  name: string;
}

interface Props {
  initialProjects: FinanceProjectRow[];
  initialEmployees: FinanceEmployeeAllocations[];
  users: UserOption[];
  projectRoles: ProjectRoleOption[];
}

/** RFC 4180 CSV cell formatter with formula injection defense */
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function FinanceAllocationsTabs({
  initialProjects,
  initialEmployees,
  users,
  projectRoles,
}: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<ProjectFilterOption>("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  // Filter out any internal Bench project from the list
  const clientProjects = useMemo(() => {
    return initialProjects.filter(
      (p) =>
        p.projectCode.toUpperCase() !== "BENCH" &&
        p.name.toLowerCase() !== "bench"
    );
  }, [initialProjects]);

  // Create an employee lookup map by employee ID for cross-project detection
  const employeesMap = useMemo(() => {
    const map: Record<string, FinanceEmployeeAllocations> = {};
    for (const emp of initialEmployees) {
      map[emp.employeeId] = emp;
    }
    return map;
  }, [initialEmployees]);

  // Filtered Projects for Project View
  const filteredProjects = useMemo(() => {
    return clientProjects.filter((p) => {
      // Search matching
      const matchesSearch =
        searchQuery === "" ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.projectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.deliveryManagerName &&
          p.deliveryManagerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        p.members.some((m) =>
          m.name.toLowerCase().includes(searchQuery.toLowerCase())
        );

      if (!matchesSearch) return false;

      // Filter matching
      if (filter === "needs-dm") return !p.deliveryManagerId;
      if (filter === "multi-project")
        return p.members.some(
          (m) => (employeesMap[m.userId]?.lines.length ?? 0) > 1
        );
      if (filter === "staffed") return p.members.length > 0;
      if (filter === "unstaffed") return p.members.length === 0;

      return true;
    });
  }, [clientProjects, searchQuery, filter, employeesMap]);

  // Export to CSV
  const handleExportCsv = () => {
    const headers = [
      "Project Code",
      "Project Name",
      "Client",
      "Approver / Delivery Manager",
      "Staffed Members Count",
      "Total Staffed %",
      "Members Breakdown",
    ];
    const rows = filteredProjects.map((p) => [
      csvCell(p.projectCode),
      csvCell(p.name),
      csvCell(p.clientName),
      csvCell(p.deliveryManagerName || "Unassigned"),
      csvCell(p.members.length),
      csvCell(p.totalAllocated),
      csvCell(p.members.map((m) => `${m.name} (${m.allocationPercentage}%)`).join("; ")),
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_project_allocations_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const needsDmCount = clientProjects.filter((p) => !p.deliveryManagerId).length;
  const multiProjectCount = clientProjects.filter((p) =>
    p.members.some((m) => (employeesMap[m.userId]?.lines.length ?? 0) > 1)
  ).length;

  return (
    <div className="space-y-6">
      {/* ─── Control Bar: Search, Filters, View Switcher & Export ─── */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Section Indicator */}
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FolderKanban className="size-4" />
          </div>
          <div>
            <span className="text-foreground">Project Staffing Roster</span>
            <span className="ml-2 font-mono text-[10px] text-muted-foreground">
              ({clientProjects.length} active projects)
            </span>
          </div>
        </div>

        {/* Right: Search, Filter Chips, View Toggle, and CSV Export */}
        <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search projects, clients, DMs, members..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-input bg-background py-1.5 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "all"
                  ? "bg-foreground text-background font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All Projects ({clientProjects.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("needs-dm")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "needs-dm"
                  ? "bg-amber-500 text-white font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Needs Approver ({needsDmCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("multi-project")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "multi-project"
                  ? "bg-indigo-600 text-white font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="size-3" />
              <span>Multi-Project ({multiProjectCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilter("staffed")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "staffed"
                  ? "bg-emerald-600 text-white font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Staffed
            </button>
          </div>

          {/* View Mode Switcher */}
          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "cards"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Cards view"
              aria-label="Cards view"
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-lg p-1.5 transition ${
                viewMode === "table"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Table view"
              aria-label="Table view"
            >
              <TableIcon className="size-4" />
            </button>
          </div>

          {/* Export CSV */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground ml-1"
          >
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* ─── Results Summary ─── */}
      <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>
          Showing{" "}
          <strong className="font-mono text-foreground">
            {filteredProjects.length}
          </strong>{" "}
          {filteredProjects.length === 1 ? "project" : "projects"}
        </span>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="text-primary hover:underline"
          >
            Clear search filter
          </button>
        )}
      </div>

      {/* ─── Project Allocations Component ─── */}
      <FinanceProjectAllocationsClient
        initialProjects={filteredProjects}
        users={users}
        projectRoles={projectRoles}
        employeesMap={employeesMap}
        viewMode={viewMode}
      />
    </div>
  );
}
