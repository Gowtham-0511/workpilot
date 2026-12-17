"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FolderOpen, ShieldCheck } from "lucide-react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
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
  projectRoles: ProjectRole[];
  employeesMap?: Record<string, FinanceEmployeeAllocations>;
}

export default function FinanceProjectAllocationsClient({
  initialProjects,
  users,
  projectRoles,
  employeesMap = {},
}: Props) {
  // Projects whose allocation editor is open below their table row.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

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
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Project &amp; Code
              </th>
              <th scope="col" className="px-4 py-3.5 font-semibold">
                Client
              </th>
              <th scope="col" className="px-4 py-3.5 font-semibold">
                Delivery Manager / Approver
              </th>
              <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                Staffed Headcount
              </th>
              <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                Total Allocated %
              </th>
              <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                Default Workflow
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {sortedProjects.map((p) => {
              const isBench =
                p.projectCode.toUpperCase() === "BENCH" ||
                p.name.toLowerCase() === "bench";

              const isOpen = expandedIds.has(p.id);

              return (
                <React.Fragment key={p.id}>
                <tr
                  onClick={() => toggleExpanded(p.id)}
                  className={`cursor-pointer transition hover:bg-muted/30 ${isOpen ? "bg-muted/30" : ""}`}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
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
                        {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                      </button>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          isBench
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                            : "bg-primary/10 text-primary border border-primary/20"
                        }`}
                      >
                        {p.projectCode}
                      </span>
                      <span className="font-semibold text-foreground">
                        {p.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground font-medium">
                    {p.clientName}
                  </td>
                  <td className="px-4 py-3.5">
                    {p.deliveryManagerName ? (
                      <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
                        <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{p.deliveryManagerName}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                        <span>Unassigned</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-foreground">
                    {p.members.length} {p.members.length === 1 ? "member" : "members"}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-primary">
                    {p.totalAllocated}%
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {p.workflowOptions?.find((w) => w.id === p.approvalWorkflowId)?.name ?? "Inherited"}
                    </Badge>
                  </td>
                </tr>
                {isOpen && (
                  <tr id={`allocation-editor-${p.id}`}>
                    <td colSpan={6} className="border-l-2 border-primary/40 bg-muted/10 p-0">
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
  );
}
