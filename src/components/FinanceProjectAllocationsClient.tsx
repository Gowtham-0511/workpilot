"use client";

import React, { useMemo } from "react";
import { FolderOpen } from "lucide-react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import ProjectAllocationCard from "./ProjectAllocationCard";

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
  // Sort projects so active client projects appear first, and the Bench Pool is placed neatly at the bottom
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
      <div className="rounded-2xl border border-border bg-card p-12 text-center">
        <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No active projects
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No active projects found matching your search.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {sortedProjects.map((project) => (
        <ProjectAllocationCard
          key={project.id}
          project={project}
          users={users}
          projectRoles={projectRoles}
          employeesMap={employeesMap}
        />
      ))}
    </div>
  );
}
