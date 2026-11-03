"use client";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  assignProjectDeliveryManager,
  addProjectMember,
  setMemberAllocation,
  removeProjectMember,
  type FinanceProjectRow,
} from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Trash2,
  UserPlus,
  Info,
  ShieldCheck,
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { SearchableSelect } from "./ui/searchable-select";
import { cn } from "@/lib/utils";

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
  project: FinanceProjectRow;
  users: UserOption[];
  projectRoles: ProjectRoleOption[];
  employeesMap?: Record<string, FinanceEmployeeAllocations>;
}

interface Msg {
  type: "success" | "error";
  text: string;
}

const PAGE_SIZE = 8;

export default function ProjectAllocationCard({
  project,
  users,
  projectRoles,
  employeesMap = {},
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);

  const isBenchProject =
    project.projectCode.toUpperCase() === "BENCH" ||
    project.name.toLowerCase() === "bench";

  // Bench starts expanded with search/pagination, other cards start expanded
  const [isExpanded, setIsExpanded] = useState(true);
  const [memberSearch, setMemberSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const todayStr = new Date().toISOString().split("T")[0];

  const [addForm, setAddForm] = useState({
    userId: "",
    projectRoleId: projectRoles[0]?.id ?? "",
    startDate: todayStr,
    allocationPercentage: 100,
  });

  const [pctEdits, setPctEdits] = useState<Record<string, number>>({});
  const [dmId, setDmId] = useState<string>(project.deliveryManagerId ?? "");

  useEffect(() => {
    setDmId(project.deliveryManagerId ?? "");
  }, [project.deliveryManagerId]);

  const hasDm = dmId !== "";

  function run(key: string, fn: () => Promise<{ success: boolean; error?: string }>) {
    setMsg(null);
    setPendingKey(key);
    startTransition(async () => {
      const res = await fn();
      if (res.success) {
        router.refresh();
      } else {
        setMsg({ type: "error", text: res.error ?? "An error occurred." });
      }
      setPendingKey(null);
    });
  }

  function handleAssignDm(deliveryManagerId: string) {
    run("dm", async () => {
      const res = await assignProjectDeliveryManager({
        projectId: project.id,
        deliveryManagerId,
      });
      if (res.success) {
        setMsg({
          type: "success",
          text: "Approver assigned successfully.",
        });
      }
      return res;
    });
  }

  function handleSetAllocation(allocationId: string) {
    const pct = pctEdits[allocationId];
    if (pct === undefined) return;
    run(`pct-${allocationId}`, async () => {
      const res = await setMemberAllocation({
        allocationId,
        allocationPercentage: pct,
      });
      if (res.success) {
        setMsg({ type: "success", text: "Allocation updated." });
        setPctEdits((prev) => {
          const next = { ...prev };
          delete next[allocationId];
          return next;
        });
      }
      return res;
    });
  }

  function handleRemoveMember(allocationId: string, name: string) {
    run(`rm-${allocationId}`, async () => {
      const res = await removeProjectMember({ allocationId });
      if (res.success) {
        setMsg({ type: "success", text: `${name} removed from project.` });
      }
      return res;
    });
  }

  function handleAddMember() {
    run("add", async () => {
      const res = await addProjectMember({
        projectId: project.id,
        userId: addForm.userId,
        projectRoleId: addForm.projectRoleId,
        startDate: addForm.startDate,
        allocationPercentage: addForm.allocationPercentage,
      });
      if (res.success) {
        setMsg({ type: "success", text: "Member allocated to project successfully." });
        setAddForm({
          userId: "",
          projectRoleId: projectRoles[0]?.id ?? "",
          startDate: todayStr,
          allocationPercentage: 100,
        });
      }
      return res;
    });
  }

  // When selecting an employee, dynamically adjust the suggested allocation %
  function handleSelectEmployee(userId: string) {
    if (!userId) {
      setAddForm((f) => ({ ...f, userId: "", allocationPercentage: 100 }));
      return;
    }

    const empData = employeesMap[userId];
    const currentAllocated = empData?.total ?? 0;
    const remainingBench = Math.max(0, 100 - currentAllocated);

    let defaultPct = 100;
    if (currentAllocated === 0) {
      // 100% on Bench -> allocate 100% to this single project
      defaultPct = 100;
    } else if (remainingBench > 0) {
      // Partially on other projects -> prefill available bench %
      defaultPct = remainingBench;
    } else {
      // Already 100% or over -> default to 50% for multi-project split
      defaultPct = 50;
    }

    setAddForm((f) => ({
      ...f,
      userId,
      allocationPercentage: defaultPct,
    }));
  }

  const selectedEmpData = addForm.userId ? employeesMap[addForm.userId] : null;
  const selectedEmpAllocated = selectedEmpData?.total ?? 0;
  const selectedEmpBench = Math.max(0, 100 - selectedEmpAllocated);

  const addFormValid =
    addForm.userId !== "" &&
    addForm.projectRoleId !== "" &&
    addForm.startDate !== "" &&
    addForm.allocationPercentage > 0 &&
    addForm.allocationPercentage <= 100;

  // Filter out existing project members and the DM from the add member options
  const existingMemberIds = new Set(project.members.map((m) => m.userId));
  if (project.deliveryManagerId) {
    existingMemberIds.add(project.deliveryManagerId);
  }

  const availableUsers = users.filter((u) => !existingMemberIds.has(u.id));

  // Filter and Paginate members
  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return project.members;
    const q = memberSearch.toLowerCase();
    return project.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.roleName.toLowerCase().includes(q)
    );
  }, [project.members, memberSearch]);

  const totalPages = Math.ceil(filteredMembers.length / PAGE_SIZE) || 1;
  const paginatedMembers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredMembers.slice(start, start + PAGE_SIZE);
  }, [filteredMembers, currentPage]);

  const handleSearchChange = (val: string) => {
    setMemberSearch(val);
    setCurrentPage(1);
  };

  return (
    <div
      className={`rounded-2xl border shadow-sm transition-all ${isBenchProject
        ? "border-amber-500/20 bg-card hover:border-amber-500/40"
        : "border-border bg-card hover:border-border/80"
        }`}
    >
      {/* Project Header */}
      <div
        className={`border-b p-4 sm:p-5 ${isBenchProject
          ? "border-amber-500/15 bg-amber-500/[0.03]"
          : "border-border bg-muted/30"
          }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              title={isExpanded ? "Collapse project card" : "Expand project card"}
            >
              {isExpanded ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 font-clock text-[0.68rem] font-bold uppercase tracking-wider ${isBenchProject
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "bg-primary/10 text-primary"
                    }`}
                >
                  {project.projectCode}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {project.clientName}
                </span>
                {isBenchProject && (
                  <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/20">
                    Internal Bench Pool
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-base font-bold text-foreground">
                {project.name}
              </h3>
              {isBenchProject && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Internal Bench project — allocate team members and assign an Approver / Bench Lead.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Team size & allocation summary */}
            <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/80 px-3.5 py-1.5 shadow-2xs">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Team Members
                </p>
                <p className="font-clock text-sm font-bold text-foreground">
                  {project.members.length} {project.members.length === 1 ? "Person" : "People"}
                </p>
              </div>
              <div className="h-6 w-px bg-border" />
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Total Project %
                </p>
                <p className="font-clock text-sm font-bold text-primary">
                  {project.totalAllocated}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Approver Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/60 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBenchProject ? "Approver / Bench Lead" : "Approver"}
              </p>
              <p className="text-xs font-medium text-foreground">
                {project.deliveryManagerName || "No Approver assigned"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-72">
            {pendingKey === "dm" && (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}
            <SearchableSelect
              id={`dm-${project.id}`}
              value={dmId}
              disabled={isPending}
              onChange={(newDm) => {
                setDmId(newDm);
                if (newDm) handleAssignDm(newDm);
              }}
              placeholder="— Choose Approver —"
              searchPlaceholder="Search approver by name..."
              options={users.map((u) => ({
                value: u.id,
                label: u.displayName,
              }))}
            />
          </div>
        </div>
      </div>

      {/* Collapsible Content */}
      {isExpanded && (
        <>
          {/* Message banner */}
          {msg && (
            <div
              role={msg.type === "error" ? "alert" : "status"}
              aria-live="polite"
              className={`flex items-center gap-3 border-b px-5 py-3 text-xs ${msg.type === "success"
                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-destructive/30 bg-destructive/10 text-destructive"
                }`}
            >
              {msg.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          {/* No-Approver Guard */}
          {!hasDm && (
            <div className="flex items-center gap-2.5 border-b border-amber-500/20 bg-amber-500/10 px-5 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
              <Info className="size-4 shrink-0" />
              <span>Assign an Approver to unlock team member allocation and timesheet approval for this project.</span>
            </div>
          )}

          {/* Project Team Members List */}
          <div className="p-4 sm:p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Assigned Team Members ({project.members.length})
              </h4>

              {/* In-Card Search for large teams */}
              {project.members.length > 5 && (
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Filter members..."
                    value={memberSearch}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background py-1 pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              )}
            </div>

            {project.members.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
                <User className="mx-auto mb-2 size-6 text-muted-foreground/40" />
                <p className="text-xs font-semibold text-foreground">
                  No team members assigned yet
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Add employees to this project using the allocation form below.
                </p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="rounded-xl border border-border bg-muted/20 p-6 text-center">
                <p className="text-xs font-medium text-muted-foreground">
                  No members match &quot;{memberSearch}&quot;.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs">
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3">Member</th>
                        <th className="py-2.5 px-3">Role</th>
                        <th className="py-2.5 px-3">
                          Project Allocation %
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          Allocated %
                        </th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedMembers.map((m) => {
                        const currentPct = pctEdits[m.allocationId ?? ""] ?? m.allocationPercentage;
                        const hasEdit = m.allocationId !== null && pctEdits[m.allocationId] !== undefined;
                        const busyPct = isPending && pendingKey === `pct-${m.allocationId}`;
                        const busyRm = isPending && pendingKey === `rm-${m.allocationId}`;

                        const empDetail = employeesMap[m.userId];
                        const totalAcrossAll = empDetail?.total ?? m.allocationPercentage;
                        const otherProjectsCount = (empDetail?.lines.length ?? 0);
                        const isMulti = otherProjectsCount > 1;

                        return (
                          <tr key={m.memberId} className="transition-colors hover:bg-muted/25">
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-foreground">{m.name}</div>
                              {isMulti ? (
                                <div className="text-[10px] text-primary">
                                  Across {empDetail?.lines.length} projects ({totalAcrossAll}% total)
                                </div>
                              ) : (
                                <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                  Single project assignment
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                {m.roleName}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="w-32 sm:w-36">
                                <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                                  <span>Project: {currentPct}%</span>
                                  <span>Other: {Math.max(0, 100 - currentPct)}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{
                                      width: `${Math.min(100, currentPct)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  step={1}
                                  value={currentPct}
                                  disabled={!hasDm || isPending || m.allocationId === null}
                                  onChange={(e) => {
                                    const aid = m.allocationId;
                                    if (!aid) return;
                                    setPctEdits((prev) => ({
                                      ...prev,
                                      [aid]: Number(e.target.value),
                                    }));
                                  }}
                                  onBlur={() => {
                                    if (hasEdit && m.allocationId !== null) {
                                      handleSetAllocation(m.allocationId);
                                    }
                                  }}
                                  className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                                />
                                <span className="font-semibold text-muted-foreground">%</span>
                                {busyPct && (
                                  <Loader2 className="size-3.5 animate-spin text-primary" />
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              {m.allocationId !== null && (
                                <button
                                  onClick={() => handleRemoveMember(m.allocationId!, m.name)}
                                  disabled={!hasDm || isPending}
                                  title="Remove member from project"
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-destructive/20 bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive transition hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {busyRm ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="size-3" />
                                  )}
                                  Remove
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {filteredMembers.length > PAGE_SIZE && (
                  <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-2 text-xs">
                    <span className="text-[11px] text-muted-foreground">
                      Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(currentPage * PAGE_SIZE, filteredMembers.length)} of{" "}
                      {filteredMembers.length} members
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="flex size-6 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <ChevronLeft className="size-3.5" />
                      </button>
                      <span className="px-2 text-[11px] font-semibold text-foreground">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="flex size-6 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <ChevronRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Add Team Member Section */}
            <div className="mt-5 rounded-xl border border-border bg-muted/20 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h5 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <UserPlus className="size-3.5 text-primary" />
                  {isBenchProject ? "Add Member to Bench" : "Add Team Member to Project"}
                </h5>
                {selectedEmpData && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Sparkles className="size-3 text-primary" />
                    Current Status:{" "}
                    <strong className="text-foreground">
                      {selectedEmpAllocated === 0
                        ? "100% Unallocated"
                        : `${selectedEmpAllocated}% allocated, ${selectedEmpBench}% available`}
                    </strong>
                  </span>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {/* Select Employee */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Select Employee
                  </label>
                  <SearchableSelect
                    value={addForm.userId}
                    disabled={!hasDm || isPending}
                    onChange={(val) => handleSelectEmployee(val)}
                    placeholder="— Select Employee —"
                    searchPlaceholder="Search employee by name..."
                    options={availableUsers.map((u) => {
                      const emp = employeesMap[u.id];
                      const allocated = emp?.total ?? 0;
                      const benchFree = Math.max(0, 100 - allocated);
                      return {
                        value: u.id,
                        label: u.displayName,
                        subLabel:
                          allocated === 0
                            ? "100% Unallocated"
                            : benchFree > 0
                              ? `${benchFree}% Available`
                              : "100% Allocated",
                        badge: (
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[9px] font-semibold",
                              allocated === 0
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : benchFree > 0
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                  : "bg-destructive/10 text-destructive"
                            )}
                          >
                            {allocated === 0
                              ? "Free"
                              : benchFree > 0
                                ? `${benchFree}% Free`
                                : "Full"}
                          </span>
                        ),
                      };
                    })}
                  />
                </div>

                {/* Select Role */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Project Role
                  </label>
                  <SearchableSelect
                    value={addForm.projectRoleId}
                    disabled={!hasDm || isPending}
                    onChange={(val) =>
                      setAddForm((f) => ({ ...f, projectRoleId: val }))
                    }
                    placeholder="— Select Role —"
                    searchPlaceholder="Search role..."
                    options={projectRoles.map((r) => ({
                      value: r.id,
                      label: r.name,
                    }))}
                  />
                </div>

                {/* Start Date */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={addForm.startDate}
                    disabled={!hasDm || isPending}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, startDate: e.target.value }))
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                  />
                </div>

                {/* Allocation % & Presets */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Allocation %
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      value={addForm.allocationPercentage}
                      disabled={!hasDm || isPending}
                      onChange={(e) =>
                        setAddForm((f) => ({
                          ...f,
                          allocationPercentage: Number(e.target.value),
                        }))
                      }
                      className="w-20 rounded-lg border border-border bg-background px-2.5 py-2 text-right text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                    />
                    <span className="text-xs font-semibold text-muted-foreground">%</span>

                    <button
                      type="button"
                      onClick={() => setAddForm((f) => ({ ...f, allocationPercentage: 100 }))}
                      disabled={!hasDm || isPending}
                      className="rounded-md border border-border bg-background px-1.5 py-1 text-[10px] font-semibold hover:bg-muted"
                      title="100% Full-time allocation"
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddForm((f) => ({ ...f, allocationPercentage: 50 }))}
                      disabled={!hasDm || isPending}
                      className="rounded-md border border-border bg-background px-1.5 py-1 text-[10px] font-semibold hover:bg-muted"
                      title="50% Half-time allocation"
                    >
                      50%
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end">
                <button
                  onClick={handleAddMember}
                  disabled={!hasDm || isPending || !addFormValid}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPending && pendingKey === "add" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <UserPlus className="size-4" />
                  )}
                  {isBenchProject ? "Assign to Bench" : "Assign to Project"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
