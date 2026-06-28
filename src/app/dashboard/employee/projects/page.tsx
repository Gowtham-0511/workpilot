import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getEmployeeProjects } from "@/actions/employee";
import EmployeeProjectsClient from "@/components/EmployeeProjectsClient";
import { FolderKanban } from "lucide-react";

export default async function EmployeeProjectsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const result = await getEmployeeProjects(user.id);
  const projects = result.success && result.data ? result.data : [];

  return (
    <div className="space-y-7">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Allocations
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <FolderKanban className="size-5" />
          </span>
          My Projects
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Where your week goes — roles, clients, and how your capacity is split.
        </p>
      </header>

      <EmployeeProjectsClient projects={projects} />
    </div>
  );
}
