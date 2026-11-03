import React from "react";
import { getCurrentUser } from "@/lib/auth";
import {
  getEmployeeProjects,
  getEmployeeAllocations,
} from "@/actions/employee";
import EmployeeProjectsClient from "@/components/EmployeeProjectsClient";
import { FolderKanban } from "lucide-react";

export default async function EmployeeProjectsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [projectsResult, allocationsResult] = await Promise.all([
    getEmployeeProjects(user.id),
    getEmployeeAllocations(user.id),
  ]);

  const projects =
    projectsResult.success && projectsResult.data ? projectsResult.data : [];
  const allocations =
    allocationsResult.success && allocationsResult.data
      ? allocationsResult.data.allocations
      : [];
  const totalAllocation =
    allocationsResult.success && allocationsResult.data
      ? allocationsResult.data.totalAllocation
      : 0;

  return (
    <div className="space-y-7">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Engagements & Capacity
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <FolderKanban className="size-5" />
          </span>
          Projects & Allocations
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Assigned projects, roles, timesheet approvers, and weekly capacity distribution.
        </p>
      </header>

      <EmployeeProjectsClient
        projects={projects}
        allocations={allocations}
        totalAllocation={totalAllocation}
      />
    </div>
  );
}
