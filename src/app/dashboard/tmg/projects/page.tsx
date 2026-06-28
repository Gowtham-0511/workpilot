import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getProjectAllocations } from "@/actions/tmg";
import ProjectAllocationsClient from "@/components/ProjectAllocationsClient";
import { FolderKanban } from "lucide-react";

export default async function TMGProjectsPage() {
  const user = await getCurrentUser();
  const projectsRes = await getProjectAllocations();

  const projects = projectsRes.success && projectsRes.data ? projectsRes.data : [];

  const isTMG = user?.userRoles?.some((ur) => ur.role.name.toLowerCase() === "tmg") || false;
  const isReadOnly = !isTMG;

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Talent Management
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <FolderKanban className="size-5" />
          </span>
          Project Allocations
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review project workloads and resource sheets, and release employees
          back to the bench.
        </p>
      </header>

      <ProjectAllocationsClient
        initialProjects={projects}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
