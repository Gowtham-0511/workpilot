"use client";

import React, { useState, useMemo } from "react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import FinanceProjectAllocationsClient from "./FinanceProjectAllocationsClient";
import FinanceAllocationsClient from "./FinanceAllocationsClient";
import {
  FolderKanban,
  Users,
  Search,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  Layers,
  Sparkles,
} from "lucide-react";

type Tab = "project" | "employee";
type FilterOption = "all" | "needs-dm" | "bench-available" | "fully-allocated" | "multi-project" | "over-capacity";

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

export default function FinanceAllocationsTabs({
  initialProjects,
  initialEmployees,
  users,
  projectRoles,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("project");
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<FilterOption>("all");

  // Create an employee lookup map by employee ID
  const employeesMap = useMemo(() => {
    const map: Record<string, FinanceEmployeeAllocations> = {};
    for (const emp of initialEmployees) {
      map[emp.employeeId] = emp;
    }
    return map;
  }, [initialEmployees]);

  // Executive Metric Calculations
  const metrics = useMemo(() => {
    const totalProjects = initialProjects.length;
    const totalEmployees = initialEmployees.length;
    const fullBenchCount = initialEmployees.filter((e) => e.lines.length === 0 || e.total === 0).length;
    const balancedCount = initialEmployees.filter((e) => e.total === 100).length;
    const overCapacityCount = initialEmployees.filter((e) => e.total > 100).length;
    const unassignedDmProjects = initialProjects.filter((p) => !p.deliveryManagerId).length;

    return {
      totalProjects,
      totalEmployees,
      fullBenchCount,
      balancedCount,
      overCapacityCount,
      unassignedDmProjects,
    };
  }, [initialProjects, initialEmployees]);

  // Filtered Projects for "By Project" View
  const filteredProjects = useMemo(() => {
    return initialProjects.filter((p) => {
      // Search matching
      const matchesSearch =
        searchQuery === "" ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.projectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.deliveryManagerName &&
          p.deliveryManagerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        p.members.some((m) => m.name.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      // Filter matching
      if (filter === "needs-dm") return !p.deliveryManagerId;
      if (filter === "multi-project") return p.members.some((m) => (employeesMap[m.userId]?.lines.length ?? 0) > 1);

      return true;
    });
  }, [initialProjects, searchQuery, filter, employeesMap]);

  // Filtered Employees for "By Employee / Bench Pool" View
  const filteredEmployees = useMemo(() => {
    return initialEmployees.filter((emp) => {
      // Search matching
      const matchesSearch =
        searchQuery === "" ||
        emp.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.lines.some((l) => l.projectName.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      // Filter matching
      if (filter === "bench-available") return emp.total < 100;
      if (filter === "fully-allocated") return emp.total === 100;
      if (filter === "over-capacity") return emp.total > 100;
      if (filter === "multi-project") return emp.lines.length > 1;

      return true;
    });
  }, [initialEmployees, searchQuery, filter]);

  return (
    <div className="space-y-6">
      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Briefcase className="size-4 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Active Projects</span>
          </div>
          <p className="mt-2 font-clock text-2xl font-bold text-foreground">
            {metrics.totalProjects}
          </p>
          {metrics.unassignedDmProjects > 0 ? (
            <p className="mt-0.5 text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
              {metrics.unassignedDmProjects} need Approver
            </p>
          ) : (
            <p className="mt-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
              All have Approvers
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="size-4 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Workforce Pool</span>
          </div>
          <p className="mt-2 font-clock text-2xl font-bold text-foreground">
            {metrics.totalEmployees}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Total active employees
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Sparkles className="size-4 text-slate-500" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Full Bench</span>
          </div>
          <p className="mt-2 font-clock text-2xl font-bold text-foreground">
            {metrics.fullBenchCount}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            100% available capacity
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-500" />
            <span className="text-[11px] font-bold uppercase tracking-wider">100% Booked</span>
          </div>
          <p className="mt-2 font-clock text-2xl font-bold text-foreground">
            {metrics.balancedCount}
          </p>
          <p className="mt-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
            Fully balanced
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <AlertTriangle className="size-4 text-rose-500" />
            <span className="text-[11px] font-bold uppercase tracking-wider">Over-Allocated</span>
          </div>
          <p className="mt-2 font-clock text-2xl font-bold text-foreground">
            {metrics.overCapacityCount}
          </p>
          <p className="mt-0.5 text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
            {metrics.overCapacityCount > 0 ? "Requires rebalancing" : "Zero conflicts"}
          </p>
        </div>
      </div>

      {/* Control Bar: View Switcher, Search, and Filter Chips */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        {/* Modern Tab Selector */}
        <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
          <button
            onClick={() => setActiveTab("project")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "project"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FolderKanban className="size-4" />
            By Project ({initialProjects.length})
          </button>
          <button
            onClick={() => setActiveTab("employee")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "employee"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="size-4" />
            Workforce & Bench Pool ({initialEmployees.length})
          </button>
        </div>

        {/* Search Input & Quick Filters */}
        <div className="flex flex-1 flex-wrap items-center gap-3 lg:justify-end">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder={
                activeTab === "project"
                  ? "Search projects, clients, DMs..."
                  : "Search employees, codes, projects..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-border bg-background py-1.5 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilter("all")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "all"
                  ? "bg-foreground text-background font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            {activeTab === "project" && (
              <button
                onClick={() => setFilter("needs-dm")}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  filter === "needs-dm"
                    ? "bg-amber-500 text-white font-semibold"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                Needs Approver
              </button>
            )}
            {activeTab === "employee" && (
              <>
                <button
                  onClick={() => setFilter("bench-available")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    filter === "bench-available"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  On Bench (Available)
                </button>
                <button
                  onClick={() => setFilter("fully-allocated")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    filter === "fully-allocated"
                      ? "bg-emerald-600 text-white font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  100% Booked
                </button>
                <button
                  onClick={() => setFilter("over-capacity")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    filter === "over-capacity"
                      ? "bg-rose-600 text-white font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Over Capacity
                </button>
              </>
            )}
            <button
              onClick={() => setFilter("multi-project")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === "multi-project"
                  ? "bg-indigo-600 text-white font-semibold"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="size-3" />
              Multi-Project
            </button>
          </div>
        </div>
      </div>

      {/* Tab Panels */}
      {activeTab === "project" ? (
        <FinanceProjectAllocationsClient
          initialProjects={filteredProjects}
          users={users}
          projectRoles={projectRoles}
          employeesMap={employeesMap}
        />
      ) : (
        <FinanceAllocationsClient initialEmployees={filteredEmployees} />
      )}
    </div>
  );
}
