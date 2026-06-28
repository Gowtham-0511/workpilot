import React from "react";
import { prisma } from "../../../../lib/prisma";
import ProjectManagementClient from "../../../../components/ProjectManagementClient";
import { FolderKanban } from "lucide-react";

export default async function FinanceProjectsPage() {
  const [projects, clients, users, projectRoles] = await Promise.all([
    prisma.project.findMany({
      include: {
        client: true,
        deliveryManager: true,
        projectActivities: {
          where: { isActive: true },
        },
        members: {
          include: {
            user: true,
            projectRole: true,
          },
        },
      },
      orderBy: {
        projectCode: "asc",
      },
    }),
    prisma.client.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { displayName: "asc" },
    }),
    prisma.projectRole.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <FolderKanban className="size-5" />
          </span>
          Project Management
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Manage projects, billing configuration, delivery-manager assignments,
          and team member allocations.
        </p>
      </header>

      <ProjectManagementClient
        initialProjects={projects}
        clients={clients}
        users={users}
        projectRoles={projectRoles}
      />
    </div>
  );
}
