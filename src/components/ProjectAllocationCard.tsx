"use client";

import React, { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import WorkflowSelect from "./WorkflowSelect";
import { assignApprovalWorkflow } from "../actions/workflows";
import {
  addProjectMember,
  setMemberAllocation,
  setMemberEndDate,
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
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { SearchableSelect } from "./ui/searchable-select";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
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
  /**
   * Render inside an expanded table row: no card frame and no project title
   * row (the table row already shows code, client, name and totals).
   */
  embedded?: boolean;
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
  embedded = false,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);

  const isBenchProject =
    project.projectCode.toUpperCase() === "BENCH" ||
    project.name.toLowerCase() === "bench";

  // Card expansion, in-card search, and pagination
  const [isExpanded, setIsExpanded] = useState(true);
  const [memberSearch, setMemberSearch] = useState("");
  // Allocation whose approval-route picker is open (one at a time).
  const [editingRouteFor, setEditingRouteFor] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Destructive Removal Confirmation State
  const [memberToRemove, setMemberToRemove] = useState<{
    allocationId: string;
    name: string;
    percentage: number;
  } | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [addForm, setAddForm] = useState({
    approvalWorkflowId: "",
    userId: "",
    projectRoleId: projectRoles[0]?.id ?? "",
    startDate: todayStr,
    endDate: "",
    allocationPercentage: 100,
  });

  const [pctEdits, setPctEdits] = useState<Record<string, number>>({});
  // Unsaved end-date edits per allocation ("" means clear the end date).
  const [endEdits, setEndEdits] = useState<Record<string, string>>({});
  // The approver is set on the Projects page; allocation needs one first.
  const hasDm = !!project.deliveryManagerId;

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

  function handleSetEndDate(allocationId: string) {
    const value = endEdits[allocationId];
    if (value === undefined) return;
    run(`end-${allocationId}`, async () => {
      const res = await setMemberEndDate({ allocationId, endDate: value || null });
      if (res.success) {
        setMsg({ type: "success", text: value ? "End date updated." : "End date cleared." });
      }
      // Drop the local edit either way: on failure the saved date shows again.
      setEndEdits((prev) => {
        const next = { ...prev };
        delete next[allocationId];
        return next;
      });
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
        approvalWorkflowId: addForm.approvalWorkflowId || null,
        projectRoleId: addForm.projectRoleId,
        startDate: addForm.startDate,
        endDate: addForm.endDate || null,
        allocationPercentage: addForm.allocationPercentage,
      });
      if (res.success) {
        setMsg({ type: "success", text: "Member allocated to project successfully." });
        setAddForm({
          approvalWorkflowId: "",
          userId: "",
          projectRoleId: projectRoles[0]?.id ?? "",
          startDate: todayStr,
          endDate: "",
          allocationPercentage: 100,
        });
      }
      return res;
    });
  }

  // When selecting an employee, dynamically adjust suggested allocation %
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
      defaultPct = 100;
    } else if (remainingBench > 0) {
      defaultPct = remainingBench;
    } else {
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
    (addForm.endDate === "" || addForm.endDate >= addForm.startDate) &&
    addForm.allocationPercentage > 0 &&
    addForm.allocationPercentage <= 100;

  // Filter out existing project members and the DM from options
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
      className={
        embedded
          ? "bg-card"
          : `rounded-2xl border shadow-xs transition-all ${
              isBenchProject
                ? "border-amber-500/25 bg-card hover:border-amber-500/40"
                : "border-border bg-card hover:border-primary/30"
            }`
      }
    >
      {/* Project Header */}
      {!embedded && (
      <div
        className={`border-b p-4 sm:p-5 ${
          isBenchProject
            ? "border-amber-500/20 bg-amber-500/[0.04]"
            : "border-border bg-muted/20"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition"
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
                  className={`rounded-md px-2 py-0.5 font-mono text-[0.68rem] font-bold uppercase tracking-wider ${
                    isBenchProject
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      : "bg-primary/10 text-primary border border-primary/20"
                  }`}
                >
                  {project.projectCode}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {project.clientName}
                </span>
                {isBenchProject && (
                  <Badge
                    variant="outline"
                    className="bg-amber-500/10 text-[10px] font-semibold text-amber-700 dark:text-amber-300 border-amber-500/30"
                  >
                    Internal Bench Pool
                  </Badge>
                )}
              </div>
              <h3 className="mt-1 text-base font-bold text-foreground">
                {project.name}
              </h3>
              {isBenchProject && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Internal Bench pool — allocate employees and assign a Bench Lead.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-background/90 px-3.5 py-1.5 shadow-2xs">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Team Members
                </p>
                <p className="font-mono text-sm font-bold text-foreground">
                  {project.members.length} {project.members.length === 1 ? "Person" : "People"}
                </p>
              </div>
              <div className="h-6 w-px bg-border" />
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Total Staffed %
                </p>
                <p className="font-mono text-sm font-bold text-primary">
                  {project.totalAllocated}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Collapsible Content */}
      {isExpanded && (
        <>
          {/* Feedback message banner */}
          {msg && (
            <div
              role={msg.type === "error" ? "alert" : "status"}
              aria-live="polite"
              className={`flex items-center gap-3 border-b px-5 py-3 text-xs ${
                msg.type === "success"
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {msg.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span className="font-medium">{msg.text}</span>
            </div>
          )}

          {/* No-Approver Guard */}
          {!hasDm && (
            <div className="flex items-center gap-2.5 border-b border-amber-500/20 bg-amber-500/10 px-5 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
              <Info className="size-4 shrink-0" />
              <span>
                This project has no Delivery Manager / Approver yet. Set one on the{" "}
                <Link href="/dashboard/finance/projects" className="underline underline-offset-2 hover:no-underline">
                  Projects page
                </Link>{" "}
                to allocate team members.
              </span>
            </div>
          )}

          {/* Project Team Members List */}
          <div className="p-4 sm:p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                Assigned Team Members ({project.members.length})
              </h4>

              {/* In-Card Search */}
              {project.members.length > 5 && (
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Filter members..."
                    value={memberSearch}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background py-1 pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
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
                    <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs font-mono">
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3">Member</th>
                        <th className="py-2.5 px-3">Role</th>
                        <th className="py-2.5 px-3">Total Allocation</th>
                        <th className="py-2.5 px-3 text-right">Project %</th>
                        <th className="py-2.5 px-3">End Date</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedMembers.map((m) => {
                        const currentPct =
                          pctEdits[m.allocationId ?? ""] ?? m.allocationPercentage;
                        const hasEdit =
                          m.allocationId !== null &&
                          pctEdits[m.allocationId] !== undefined;
                        const busyPct =
                          isPending && pendingKey === `pct-${m.allocationId}`;

                        const empDetail = employeesMap[m.userId];
                        const totalAcrossAll =
                          empDetail?.total ?? m.allocationPercentage;
                        // employeesMap totals include this project's saved %, so
                        // subtract it to get what the person has elsewhere.
                        const otherPct = Math.max(
                          0,
                          totalAcrossAll - m.allocationPercentage
                        );
                        const totalPct = otherPct + currentPct;
                        const isOverAllocated = totalPct > 100;
                        const routeName = m.approvalWorkflowId
                          ? project.workflowOptions?.find(
                              (w) => w.id === m.approvalWorkflowId
                            )?.name ?? "Inactive workflow"
                          : "Project default";

                        return (
                          <tr
                            key={m.memberId}
                            className="transition-colors hover:bg-muted/25"
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-foreground">
                                {m.name}
                              </div>
                              {m.allocationId &&
                                (editingRouteFor === m.allocationId ? (
                                  <div className="mt-2 min-w-64 space-y-1.5">
                                    <WorkflowSelect
                                      options={project.workflowOptions ?? []}
                                      value={m.approvalWorkflowId ?? ""}
                                      onChange={(id) => {
                                        const aid = m.allocationId;
                                        setEditingRouteFor(null);
                                        run(`workflow-${aid}`, () =>
                                          assignApprovalWorkflow({
                                            allocationId: aid,
                                            workflowId: id || null,
                                          })
                                        );
                                      }}
                                      disabled={isPending}
                                      inheritedLabel="Project default"
                                      inheritedWorkflowId={
                                        project.approvalWorkflowId ?? undefined
                                      }
                                      countryCode={
                                        project.employeeCountries?.[m.userId]
                                      }
                                      ownerCategory={
                                        m.userId === project.projectManagerId
                                          ? "PROJECT_MANAGER"
                                          : m.userId === project.deliveryManagerId
                                            ? "DELIVERY_MANAGER"
                                            : "TEAM_MEMBER"
                                      }
                                      label={`Approval route for ${m.name}`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setEditingRouteFor(null)}
                                      className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <span>
                                      Approval:{" "}
                                      <span className="text-foreground">
                                        {routeName}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingRouteFor(m.allocationId)
                                      }
                                      disabled={isPending}
                                      className="font-medium text-primary hover:underline disabled:opacity-50"
                                    >
                                      Change
                                    </button>
                                  </div>
                                ))}
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                {m.roleName}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="w-40">
                                <div className="mb-1 flex justify-between font-mono text-[10px] text-muted-foreground">
                                  <span>This project {currentPct}%</span>
                                  <span>Other {otherPct}%</span>
                                </div>
                                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className={`h-full transition-all duration-300 ${isOverAllocated ? "bg-destructive" : "bg-primary"}`}
                                    style={{ width: `${Math.min(100, currentPct)}%` }}
                                  />
                                  <div
                                    className="h-full bg-muted-foreground/35 transition-all duration-300"
                                    style={{
                                      width: `${Math.max(0, Math.min(100 - currentPct, otherPct))}%`,
                                    }}
                                  />
                                </div>
                                <div
                                  className={`mt-1 font-mono text-[10px] font-semibold ${
                                    isOverAllocated
                                      ? "text-destructive"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  Total {totalPct}%
                                  {isOverAllocated && " · Over-allocated"}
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
                                  disabled={
                                    !hasDm || isPending || m.allocationId === null
                                  }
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
                                  className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                                />
                                <span className="font-semibold text-muted-foreground">
                                  %
                                </span>
                                {busyPct && (
                                  <Loader2 className="size-3.5 animate-spin text-primary" />
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              {m.allocationId !== null ? (
                                <div className="flex flex-col gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="date"
                                      aria-label={`End date for ${m.name}`}
                                      value={endEdits[m.allocationId] ?? m.endDate ?? ""}
                                      min={m.startDate ?? undefined}
                                      disabled={!hasDm || isPending}
                                      onChange={(e) => {
                                        const aid = m.allocationId;
                                        if (!aid) return;
                                        setEndEdits((prev) => ({ ...prev, [aid]: e.target.value }));
                                      }}
                                      onBlur={() => {
                                        const aid = m.allocationId;
                                        if (!aid || endEdits[aid] === undefined) return;
                                        if ((endEdits[aid] || null) === (m.endDate ?? null)) {
                                          setEndEdits((prev) => {
                                            const next = { ...prev };
                                            delete next[aid];
                                            return next;
                                          });
                                          return;
                                        }
                                        handleSetEndDate(aid);
                                      }}
                                      className="w-32 rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                                    />
                                    {isPending && pendingKey === `end-${m.allocationId}` && (
                                      <Loader2 className="size-3.5 animate-spin text-primary" />
                                    )}
                                  </div>
                                  {!m.endDate ? (
                                    <span className="text-[10px] text-muted-foreground">No end date</span>
                                  ) : m.endDate < todayStr ? (
                                    <span className="text-[10px] font-semibold text-destructive">Ended</span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              {m.allocationId !== null && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMemberToRemove({
                                      allocationId: m.allocationId!,
                                      name: m.name,
                                      percentage: m.allocationPercentage,
                                    })
                                  }
                                  disabled={!hasDm || isPending}
                                  title="Remove member from project"
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-destructive/20 bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive transition hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Trash2 className="size-3" />
                                  <span>Remove</span>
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
                    <span className="text-[11px] text-muted-foreground font-mono">
                      Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(currentPage * PAGE_SIZE, filteredMembers.length)}{" "}
                      of {filteredMembers.length} members
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          setCurrentPage((p) => Math.max(1, p - 1))
                        }
                        disabled={currentPage === 1}
                        className="flex size-6 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <ChevronLeft className="size-3.5" />
                      </button>
                      <span className="px-2 text-[11px] font-semibold text-foreground font-mono">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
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
                  {isBenchProject
                    ? "Add Member to Bench"
                    : "Add Team Member to Project"}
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

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                  />
                </div>

                {/* End Date */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    End Date <span className="font-normal">(optional)</span>
                  </label>
                  <input
                    type="date"
                    value={addForm.endDate}
                    min={addForm.startDate || undefined}
                    disabled={!hasDm || isPending}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, endDate: e.target.value }))
                    }
                    aria-describedby={`end-hint-${project.id}`}
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                  />
                  <span id={`end-hint-${project.id}`} className="text-[10px] text-muted-foreground">
                    {addForm.endDate !== "" && addForm.endDate < addForm.startDate
                      ? "Must be on or after the start date."
                      : project.projectEndDate
                        ? `Empty = ends with the project (${project.projectEndDate}).`
                        : "Empty = no end date."}
                  </span>
                </div>

                {/* Allocation % & Quick Buttons */}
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
                      className="w-20 rounded-lg border border-border bg-background px-2.5 py-2 text-right text-xs font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                    />
                    <span className="text-xs font-semibold text-muted-foreground">
                      %
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setAddForm((f) => ({
                          ...f,
                          allocationPercentage: 100,
                        }))
                      }
                      disabled={!hasDm || isPending}
                      aria-pressed={addForm.allocationPercentage === 100}
                      className={cn(
                        "cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        addForm.allocationPercentage === 100
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                      )}
                      title="100% Full-time allocation"
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAddForm((f) => ({
                          ...f,
                          allocationPercentage: 50,
                        }))
                      }
                      disabled={!hasDm || isPending}
                      aria-pressed={addForm.allocationPercentage === 50}
                      className={cn(
                        "cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        addForm.allocationPercentage === 50
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                      )}
                      title="50% Half-time allocation"
                    >
                      50%
                    </button>
                  </div>
                </div>

                {/* Submit Allocation Button */}
                <div className="flex items-end">
                  <Button
                    type="button"
                    onClick={handleAddMember}
                    disabled={!hasDm || !addFormValid || isPending}
                    className="w-full gap-2 text-xs"
                  >
                    {isPending && pendingKey === "add" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="size-3.5" />
                    )}
                    <span>Allocate to Project</span>
                  </Button>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-muted-foreground">
                New members follow the project&apos;s default approval workflow, set on
                the Projects page. Use &quot;Change&quot; on a member to give them a
                different route.
              </p>
            </div>
          </div>
        </>
      )}

      {/* ─── Member Removal Confirmation Dialog ─── */}
      <Dialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => !open && !isPending && setMemberToRemove(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md overflow-y-auto overflow-x-hidden p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <Trash2 className="size-5" />
              </div>
              <DialogTitle className="text-base font-bold text-foreground">
                Remove Member from Project
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Are you sure you want to remove{" "}
              <strong className="text-foreground">{memberToRemove?.name}</strong> from{" "}
              <strong className="text-foreground">{project.name}</strong>?
            </DialogDescription>
          </DialogHeader>

          <div className="my-2 space-y-2 text-xs text-muted-foreground">
            <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-destructive space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="size-4 shrink-0" />
                <span>Allocation Impact ({memberToRemove?.percentage}%)</span>
              </p>
              <p className="text-[11px] leading-relaxed">
                This employee will be unassigned from this project. Previously submitted and approved timesheets are preserved in history.
              </p>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 mt-4 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setMemberToRemove(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() => {
                if (memberToRemove) {
                  const { allocationId, name } = memberToRemove;
                  setMemberToRemove(null);
                  handleRemoveMember(allocationId, name);
                }
              }}
            >
              {isPending ? "Removing…" : "Yes, Remove Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
