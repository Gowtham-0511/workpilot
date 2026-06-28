import React from "react";
import { prisma } from "@/lib/prisma";
import FinanceReleaseClient from "@/components/FinanceReleaseClient";
import { UserMinus } from "lucide-react";

export default async function FinanceReleasePage() {
  // Query all active projects and fetch their team members
  const projects = await prisma.project.findMany({
    where: { isActive: true },
    select: {
      id: true,
      projectCode: true,
      name: true,
      members: {
        where: { isActive: true },
        select: {
          user: {
            select: {
              id: true,
              displayName: true,
            },
          },
        },
      },
    },
    orderBy: {
      projectCode: "asc",
    },
  });

  // Map to format that component expects
  const formattedProjects = projects.map((p) => ({
    id: p.id,
    projectCode: p.projectCode,
    name: p.name,
    members: p.members.map((m) => ({
      id: m.user.id,
      name: m.user.displayName,
    })),
  }));

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/15">
            <UserMinus className="size-5" />
          </span>
          Release Resource
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Perform a project release to return an active team member back to the bench.
        </p>
      </header>

      <FinanceReleaseClient projects={formattedProjects} />
    </div>
  );
}
