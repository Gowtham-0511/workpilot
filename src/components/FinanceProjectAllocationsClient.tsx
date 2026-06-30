"use client";

import React from "react";
import { FolderOpen } from "lucide-react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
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
}

export default function FinanceProjectAllocationsClient({
  initialProjects,
  users,
  projectRoles,
}: Props) {
  if (initialProjects.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center">
        <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No active projects
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No active projects found. Create a project first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {initialProjects.map((project) => (
        <ProjectAllocationCard
          key={project.id}
          project={project}
          users={users}
          projectRoles={projectRoles}
        />
      ))}
    </div>
  );
}
