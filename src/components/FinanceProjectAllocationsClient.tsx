"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, FolderOpen, Loader2 } from "lucide-react";
import {
  assignProjectDeliveryManager,
  type FinanceProjectRow,
} from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import {
  EMPTY_ELIGIBLE_MANAGERS_MESSAGE,
  formatManagerOptionLabel,
  managerOptions,
  type ProjectLeaderOption,
} from "@/lib/projects/rules";
import ProjectAllocationCard from "./ProjectAllocationCard";
import { Badge } from "./ui/badge";

interface User {
  id: string;
  displayName: string;
}

interface ProjectRole {
  id: string;
  name: string;
}

interface Props {
  initialProjects: FinanceProjectRow[];
  users: User[];
  eligibleManagers?: ProjectLeaderOption[];
  projectRoles: ProjectRole[];
  employeesMap?: Record<string, FinanceEmployeeAllocations>;
}

export default function FinanceProjectAllocationsClient({
  initialProjects,
  users,
  eligibleManagers = [],
  projectRoles,
  employeesMap = {},
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingDmProjectId, setPendingDmProjectId] = useState<string | null>(null);
  const [dmError, setDmError] = useState<string | null>(null);

  // Projects whose allocation editor is open below their table row.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const handleAssignDm = (projectId: string, deliveryManagerId: string) => {
    if (!deliveryManagerId) return;
    setDmError(null);
    setPendingDmProjectId(projectId);
    startTransition(async () => {
      const res = await assignProjectDeliveryManager({ projectId, deliveryManagerId });
      if (res.success) {
        router.refresh();
      } else {
        setDmError(res.error || "Failed to update Delivery Manager.");
      }
      setPendingDmProjectId(null);
    });
  };

  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Sort projects so active client projects appear first, and Bench Pool is at the bottom
  const sortedProjects = useMemo(() => {
    return [...initialProjects].sort((a, b) => {
      const aIsBench =
        a.projectCode.toUpperCase() === "BENCH" ||
        a.name.toLowerCase() === "bench";
      const bIsBench =
        b.projectCode.toUpperCase() === "BENCH" ||
        b.name.toLowerCase() === "bench";

      if (aIsBench && !bIsBench) return 1;
      if (!aIsBench && bIsBench) return -1;
      return a.projectCode.localeCompare(b.projectCode);
    });
  }, [initialProjects]);

  if (sortedProjects.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
        <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No active projects found
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No active projects match your search or filter criteria.
        </p>
      </div>
    );
  }

  // High-Density Ledger Table Mode
  return (
    <div className="space-y-3">
      {eligibleManagers.length === 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          {EMPTY_ELIGIBLE_MANAGERS_MESSAGE}
        </div>
      )}
      {dmError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {dmError}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="w-10 px-3 py-3.5 font-semibold">
                  <span className="sr-only">Expand</span>
                </th>
                <th scope="col" className="px-4 py-3.5 font-semibold">
                  Code
                </th>
                <th scope="col" className="px-4 py-3.5 font-semibold">
                  Client
                </th>
                <th scope="col" className="px-4 py-3.5 font-semibold">
                  Project
                </th>
                <th scope="col" className="px-4 py-3.5 font-semibold">
                  Delivery Manager
                </th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                  Team
                </th>
                <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                  Total Staffed %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {sortedProjects.map((p) => {
                const isBench =
                  p.projectCode.toUpperCase() === "BENCH" ||
                  p.name.toLowerCase() === "bench";

                const isOpen = expandedIds.has(p.id);
                const dmChoices = managerOptions(
                  eligibleManagers,
                  p.deliveryManagerId
                    ? {
                        id: p.deliveryManagerId,
                        displayName: p.deliveryManagerName ?? "Unknown",
                      }
                    : null
                );
                const dmBusy = isPending && pendingDmProjectId === p.id;

                return (
                  <React.Fragment key={p.id}>
                    <tr
                      onClick={() => toggleExpanded(p.id)}
                      className={`cursor-pointer transition hover:bg-muted/30 ${isOpen ? "bg-muted/30" : ""}`}
                    >
                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpanded(p.id);
                          }}
                          aria-expanded={isOpen}
                          aria-controls={`allocation-editor-${p.id}`}
                          aria-label={`${isOpen ? "Hide" : "Manage"} allocations for ${p.name}`}
                          className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        >
                          {isOpen ? (
                            <ChevronDown className="size-3.5" />
                          ) : (
                            <ChevronRight className="size-3.5" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isBench
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                              : "bg-primary/10 text-primary border border-primary/20"
                          }`}
                        >
                          {p.projectCode}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground font-medium">
                        {p.clientName}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {p.name}
                          </span>
                          {isBench && (
                            <Badge
                              variant="outline"
                              className="bg-amber-500/10 text-[10px] font-semibold text-amber-700 dark:text-amber-300 border-amber-500/30"
                            >
                              Internal Bench Pool
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td
                        className="px-4 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`Delivery Manager for ${p.name}`}
                            value={p.deliveryManagerId ?? ""}
                            disabled={isPending}
                            onChange={(e) => handleAssignDm(p.id, e.target.value)}
                            className="h-8 min-w-[180px] max-w-[230px] rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                          >
                            <option value="" disabled>
                              {eligibleManagers.length === 0
                                ? EMPTY_ELIGIBLE_MANAGERS_MESSAGE
                                : "— Select Delivery Manager —"}
                            </option>
                            {dmChoices.map((manager) => (
                              <option key={manager.id} value={manager.id}>
                                {manager.isEligibleManager
                                  ? manager.displayName
                                  : formatManagerOptionLabel({
                                      id: manager.id,
                                      displayName: manager.displayName,
                                      isEligibleManager: false,
                                    })}
                              </option>
                            ))}
                          </select>
                          {dmBusy && (
                            <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-foreground tabular-nums">
                        {p.members.length}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-primary tabular-nums">
                        {p.totalAllocated}%
                      </td>
                    </tr>
                    {isOpen && (
                      <tr id={`allocation-editor-${p.id}`}>
                        <td colSpan={7} className="border-l-2 border-primary/40 bg-muted/10 p-0">
                          <ProjectAllocationCard
                            project={p}
                            users={users}
                            projectRoles={projectRoles}
                            employeesMap={employeesMap}
                            embedded
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
