"use client";

import React, { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { assignApprovalWorkflow } from "../actions/workflows";
import {
  approverLabels,
  approverShortLabels,
  findCountryRule,
  type WorkflowOption,
} from "../lib/workflows/rules";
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
  ChevronDown,
  ChevronUp,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ListPlus,
} from "lucide-react";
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
import MemberTaskGrantsDialog from "./MemberTaskGrantsDialog";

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

function summarizeWorkflowShort(workflow: WorkflowOption | undefined): string {
  if (!workflow) return "Existing manager approval rules";
  if (workflow.description?.trim()) return workflow.description.trim();
  const preview = workflow.rules
    .slice(0, 3)
    .map(
      (rule) =>
        `${rule.countryCode === "*" ? "Default" : rule.countryCode}: ${approverShortLabels[rule.approver]}`
    )
    .join("; ");
  return workflow.rules.length > 3 ? `${preview}…` : preview;
}

function describeWorkflowFull(
  workflow: WorkflowOption | undefined,
  inheritedWorkflow: WorkflowOption | undefined,
  countryCode?: string,
  ownerCategory?: "TEAM_MEMBER" | "PROJECT_MANAGER" | "DELIVERY_MANAGER"
): string {
  if (ownerCategory === "PROJECT_MANAGER") {
    return "Project Manager entries → their reporting manager.";
  }
  if (ownerCategory === "DELIVERY_MANAGER") {
    return "Delivery Manager entries → Project Manager.";
  }
  const active = workflow ?? inheritedWorkflow;
  if (!active) return "Existing manager approval rules.";

  const lines: string[] = [`${active.name} (v${active.version})`];
  if (active.description?.trim()) {
    lines.push(active.description.trim());
  }
  if (countryCode) {
    const matching = findCountryRule(active.rules, countryCode);
    if (matching) {
      lines.push(`This member (${countryCode}): ${approverLabels[matching.approver]}`);
    }
  }
  for (const rule of active.rules) {
    const scope = rule.countryCode === "*" ? "Other countries" : rule.countryCode;
    lines.push(`${scope}: ${approverLabels[rule.approver]}`);
  }
  return lines.join("\n");
}

function AllocationGauge({
  currentPct,
  otherPct,
}: {
  currentPct: number;
  otherPct: number;
}) {
  const totalPct = Math.round((otherPct + currentPct) * 100) / 100;
  const isOverAllocated = totalPct > 100;
  return (
    <div className="w-40">
      <div className="mb-1 flex justify-between font-mono text-[10px] text-muted-foreground">
        <span>This {currentPct}%</span>
        <span>Other {otherPct}%</span>
      </div>
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full transition-all duration-300 ${isOverAllocated ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${Math.min(100, Math.max(0, currentPct))}%` }}
        />
        <div
          className="h-full bg-muted-foreground/35 transition-all duration-300"
          style={{
            width: `${Math.max(0, Math.min(100 - Math.max(0, currentPct), otherPct))}%`,
          }}
        />
      </div>
      <div
        className={`mt-1 font-mono text-[10px] font-semibold ${
          isOverAllocated ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        Total {totalPct}%
        {isOverAllocated && " · Over-allocated"}
      </div>
    </div>
  );
}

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
  const [currentPage, setCurrentPage] = useState(1);

  // Destructive Removal Confirmation State
  const [memberToRemove, setMemberToRemove] = useState<{
    allocationId: string;
    name: string;
    percentage: number;
  } | null>(null);
  const [taskGrantMember, setTaskGrantMember] = useState<{ allocationId: string; name: string } | null>(null);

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

  const workflowOptions = project.workflowOptions ?? [];
  const projectDefaultWorkflow = workflowOptions.find(
    (w) => w.id === project.approvalWorkflowId
  );
  const projectDefaultSummary = summarizeWorkflowShort(projectDefaultWorkflow);
  const projectDefaultTooltip = describeWorkflowFull(
    projectDefaultWorkflow,
    undefined
  );

  function handleSaveEndDate(allocationId: string, nextValue: string) {
    run(`end-${allocationId}`, async () => {
      const res = await setMemberEndDate({
        allocationId,
        endDate: nextValue || null,
      });
      if (res.success) {
        setMsg({
          type: "success",
          text: nextValue ? "End date updated." : "End date cleared.",
        });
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

  function handleSetEndDate(allocationId: string) {
    const value = endEdits[allocationId];
    if (value === undefined) return;
    handleSaveEndDate(allocationId, value);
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
          {/* One-line Project Default Approval Workflow Bar */}
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-muted/20 px-4 py-2.5 text-xs">
            <label
              htmlFor={`project-default-wf-${project.id}`}
              className="shrink-0 font-semibold text-foreground"
            >
              Project default approval workflow
            </label>
            <select
              id={`project-default-wf-${project.id}`}
              value={project.approvalWorkflowId ?? ""}
              disabled={isPending}
              onChange={(e) => {
                const nextId = e.target.value;
                run("project-workflow", () =>
                  assignApprovalWorkflow({
                    projectId: project.id,
                    workflowId: nextId || null,
                  })
                );
              }}
              className="h-8 min-w-[210px] max-w-[260px] rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
            >
              <option value="">Existing manager approval rules</option>
              {workflowOptions.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name} · v{wf.version}
                </option>
              ))}
              {project.approvalWorkflowId && !projectDefaultWorkflow && (
                <option value={project.approvalWorkflowId}>
                  Previously selected workflow (inactive)
                </option>
              )}
            </select>
            {isPending && pendingKey === "project-workflow" && (
              <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
            )}
            <span
              className="min-w-0 flex-1 truncate text-muted-foreground"
              title={projectDefaultTooltip}
            >
              {projectDefaultSummary}
            </span>
            <Link
              href="/dashboard/finance/workflows"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-semibold text-primary hover:underline"
            >
              Create workflow
            </Link>
          </div>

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
                Select a Delivery Manager in the project row above to allocate team members.
              </span>
            </div>
          )}

          {/* Project Team Members Table (+ Inline Add Member Last Row) */}
          <div className="p-4 sm:p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                Assigned Team Members ({project.members.length})
              </h4>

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

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                  <thead className="bg-muted/90 font-mono">
                    <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Approval workflow</th>
                      <th className="py-2.5 px-3">Allocation gauge</th>
                      <th className="py-2.5 px-3 text-right">Project %</th>
                      <th className="py-2.5 px-3">Start Date</th>
                      <th className="py-2.5 px-3">End Date</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {project.members.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-5 px-3 text-center text-xs text-muted-foreground"
                        >
                          No team members assigned yet. Add a team member in the row below.
                        </td>
                      </tr>
                    ) : filteredMembers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-5 px-3 text-center text-xs text-muted-foreground"
                        >
                          No members match &quot;{memberSearch}&quot;.
                        </td>
                      </tr>
                    ) : (
                      paginatedMembers.map((m) => {
                        const currentPct =
                          pctEdits[m.allocationId ?? ""] ?? m.allocationPercentage;
                        const hasEdit =
                          m.allocationId !== null &&
                          pctEdits[m.allocationId] !== undefined;
                        const busyPct =
                          isPending && pendingKey === `pct-${m.allocationId}`;
                        const busyWf =
                          isPending && pendingKey === `workflow-${m.allocationId}`;

                        const empDetail = employeesMap[m.userId];
                        const totalAcrossAll =
                          empDetail?.total ?? m.allocationPercentage;
                        const otherPct = Math.max(
                          0,
                          totalAcrossAll - m.allocationPercentage
                        );

                        const memberWf = workflowOptions.find(
                          (w) => w.id === m.approvalWorkflowId
                        );
                        const memberOwnerCategory =
                          m.userId === project.projectManagerId
                            ? "PROJECT_MANAGER"
                            : m.userId === project.deliveryManagerId
                              ? "DELIVERY_MANAGER"
                              : "TEAM_MEMBER";
                        const memberWfTooltip = describeWorkflowFull(
                          memberWf,
                          projectDefaultWorkflow,
                          project.employeeCountries?.[m.userId],
                          memberOwnerCategory
                        );

                        return (
                          <tr
                            key={m.memberId}
                            className="transition-colors hover:bg-muted/25"
                          >
                            <td className="py-2.5 px-3 font-semibold text-foreground whitespace-nowrap">
                              {m.name}
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                {m.roleName}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              {m.allocationId ? (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    aria-label={`Approval workflow for ${m.name}`}
                                    title={memberWfTooltip}
                                    value={m.approvalWorkflowId ?? ""}
                                    disabled={isPending}
                                    onChange={(e) => {
                                      const aid = m.allocationId;
                                      const id = e.target.value;
                                      run(`workflow-${aid}`, () =>
                                        assignApprovalWorkflow({
                                          allocationId: aid,
                                          workflowId: id || null,
                                        })
                                      );
                                    }}
                                    className="h-7 max-w-[175px] rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                                  >
                                    <option value="">Project default</option>
                                    {workflowOptions.map((wf) => (
                                      <option key={wf.id} value={wf.id}>
                                        {wf.name} · v{wf.version}
                                      </option>
                                    ))}
                                    {m.approvalWorkflowId && !memberWf && (
                                      <option value={m.approvalWorkflowId}>
                                        Inactive workflow
                                      </option>
                                    )}
                                  </select>
                                  {busyWf && (
                                    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                                  )}
                                </div>
                              ) : (
                                <span
                                  className="text-muted-foreground"
                                  title={memberWfTooltip}
                                >
                                  —
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <AllocationGauge
                                currentPct={currentPct}
                                otherPct={otherPct}
                              />
                            </td>

                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  aria-label={`Project allocation percentage for ${m.name}`}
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

                            <td className="py-2.5 px-3 font-mono text-[11px] text-foreground whitespace-nowrap">
                              {m.startDate || "—"}
                            </td>

                            <td className="py-2.5 px-3">
                              {m.allocationId !== null ? (
                                <div className="flex flex-col gap-0.5">
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="date"
                                      aria-label={`End date for ${m.name}`}
                                      value={endEdits[m.allocationId] ?? m.endDate ?? ""}
                                      min={m.startDate ?? undefined}
                                      disabled={!hasDm || isPending}
                                      onChange={(e) => {
                                        const aid = m.allocationId;
                                        if (!aid) return;
                                        setEndEdits((prev) => ({
                                          ...prev,
                                          [aid]: e.target.value,
                                        }));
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
                                    {m.endDate && (
                                      <button
                                        type="button"
                                        aria-label={`Clear end date for ${m.name}`}
                                        title="Clear end date (ongoing)"
                                        disabled={!hasDm || isPending}
                                        onClick={() =>
                                          handleSaveEndDate(m.allocationId!, "")
                                        }
                                        className="rounded px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                                      >
                                        Clear
                                      </button>
                                    )}
                                    {isPending &&
                                      pendingKey === `end-${m.allocationId}` && (
                                        <Loader2 className="size-3.5 animate-spin text-primary" />
                                      )}
                                  </div>
                                  {!m.endDate ? (
                                    <span className="text-[10px] text-muted-foreground">
                                      — (ongoing)
                                    </span>
                                  ) : m.endDate < todayStr ? (
                                    <span className="text-[10px] font-semibold text-destructive">
                                      Ended
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {m.allocationId !== null && (
                                <button
                                  type="button"
                                  onClick={() => setTaskGrantMember({ allocationId: m.allocationId!, name: m.name })}
                                  disabled={isPending}
                                  title="Give this member extra tasks on top of the project's tasks"
                                  aria-label={`Extra tasks for ${m.name}`}
                                  className="mr-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted/40 px-2 py-1 text-[11px] font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <ListPlus className="size-3" />
                                  <span>Tasks{m.extraTaskCount ? ` +${m.extraTaskCount}` : ""}</span>
                                </button>
                              )}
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
                      })
                    )}

                    {/* Last Row: Inline Add Team Member Form */}
                    <tr className="bg-muted/25 border-t-2 border-border">
                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Add employee to ${project.name}`}
                          value={addForm.userId}
                          disabled={!hasDm || isPending}
                          onChange={(e) => handleSelectEmployee(e.target.value)}
                          className="h-8 w-full min-w-[165px] rounded-lg border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                        >
                          <option value="">+ Select employee…</option>
                          {availableUsers.map((u) => {
                            const emp = employeesMap[u.id];
                            const allocated = emp?.total ?? 0;
                            const benchFree = Math.max(0, 100 - allocated);
                            const hint =
                              allocated === 0
                                ? "Free"
                                : benchFree > 0
                                  ? `${benchFree}% free`
                                  : "100% allocated";
                            return (
                              <option key={u.id} value={u.id}>
                                {u.displayName} ({hint})
                              </option>
                            );
                          })}
                        </select>
                      </td>

                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Role for new member on ${project.name}`}
                          value={addForm.projectRoleId}
                          disabled={!hasDm || isPending}
                          onChange={(e) =>
                            setAddForm((f) => ({
                              ...f,
                              projectRoleId: e.target.value,
                            }))
                          }
                          className="h-8 min-w-[130px] rounded-lg border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                        >
                          {projectRoles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Workflow for new member on ${project.name}`}
                          title={describeWorkflowFull(
                            workflowOptions.find(
                              (w) => w.id === addForm.approvalWorkflowId
                            ),
                            projectDefaultWorkflow,
                            addForm.userId
                              ? project.employeeCountries?.[addForm.userId]
                              : undefined
                          )}
                          value={addForm.approvalWorkflowId}
                          disabled={!hasDm || isPending}
                          onChange={(e) =>
                            setAddForm((f) => ({
                              ...f,
                              approvalWorkflowId: e.target.value,
                            }))
                          }
                          className="h-8 max-w-[175px] rounded-lg border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                        >
                          <option value="">Project default</option>
                          {workflowOptions.map((wf) => (
                            <option key={wf.id} value={wf.id}>
                              {wf.name} · v{wf.version}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-3">
                        {addForm.userId ? (
                          <AllocationGauge
                            currentPct={addForm.allocationPercentage}
                            otherPct={selectedEmpAllocated}
                          />
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            {selectedEmpBench === 100
                              ? "Select employee"
                              : `${selectedEmpBench}% available`}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            aria-label="New member allocation percentage"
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
                            className="h-8 w-16 rounded-lg border border-border bg-background px-2 text-right text-xs font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                          />
                          <span className="text-xs font-semibold text-muted-foreground">
                            %
                          </span>
                          <div
                            role="group"
                            aria-label="Allocation presets"
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-0.5"
                          >
                            {([100, 50] as const).map((presetPct) => {
                              const isSelected =
                                addForm.allocationPercentage === presetPct;
                              return (
                                <Button
                                  key={presetPct}
                                  type="button"
                                  size="xs"
                                  variant={isSelected ? "default" : "outline"}
                                  aria-pressed={isSelected}
                                  disabled={!hasDm || isPending}
                                  onClick={() =>
                                    setAddForm((f) => ({
                                      ...f,
                                      allocationPercentage: presetPct,
                                    }))
                                  }
                                  title={`${presetPct}% allocation`}
                                  className="cursor-pointer font-semibold"
                                >
                                  {presetPct}%
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <input
                          type="date"
                          aria-label="New member start date"
                          value={addForm.startDate}
                          disabled={!hasDm || isPending}
                          onChange={(e) =>
                            setAddForm((f) => ({ ...f, startDate: e.target.value }))
                          }
                          className="h-8 w-32 rounded-lg border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                        />
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex flex-col gap-0.5">
                          <input
                            type="date"
                            aria-label="New member end date"
                            value={addForm.endDate}
                            min={addForm.startDate || undefined}
                            disabled={!hasDm || isPending}
                            onChange={(e) =>
                              setAddForm((f) => ({ ...f, endDate: e.target.value }))
                            }
                            aria-describedby={`end-hint-${project.id}`}
                            className="h-8 w-32 rounded-lg border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-50"
                          />
                          <span
                            id={`end-hint-${project.id}`}
                            className={cn(
                              "text-[10px]",
                              addForm.endDate !== "" &&
                                addForm.endDate < addForm.startDate
                                ? "font-semibold text-destructive"
                                : "text-muted-foreground"
                            )}
                          >
                            {addForm.endDate !== "" &&
                            addForm.endDate < addForm.startDate
                              ? "Must be on or after start date."
                              : project.projectEndDate
                                ? `Blank = ${project.projectEndDate}`
                                : "Blank = — (ongoing)"}
                          </span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddMember}
                          disabled={!hasDm || !addFormValid || isPending}
                          className="gap-1.5 text-xs"
                        >
                          {isPending && pendingKey === "add" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="size-3.5" />
                          )}
                          <span>Add</span>
                        </Button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {filteredMembers.length > PAGE_SIZE && (
                <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-2 text-xs">
                  <span className="text-[11px] text-muted-foreground font-mono">
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(currentPage * PAGE_SIZE, filteredMembers.length)} of{" "}
                    {filteredMembers.length} members
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="flex size-6 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted disabled:opacity-40"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <span className="px-2 text-[11px] font-semibold text-foreground font-mono">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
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
          </div>
        </>
      )}

      <MemberTaskGrantsDialog
        allocationId={taskGrantMember?.allocationId ?? null}
        memberName={taskGrantMember?.name ?? ""}
        onClose={() => setTaskGrantMember(null)}
        onSaved={(text) => {
          setTaskGrantMember(null);
          setMsg({ type: "success", text });
        }}
      />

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
