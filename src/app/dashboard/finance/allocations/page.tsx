import React from "react";
import { Scale } from "lucide-react";
import { getFinanceAllocations } from "../../../../actions/finance-allocations";
import { getFinanceProjects } from "../../../../actions/finance-project-allocations";
import { prisma } from "../../../../lib/prisma";
import FinanceAllocationsTabs from "../../../../components/FinanceAllocationsTabs";

export default async function FinanceAllocationsPage() {
  const [projectsRes, allocationsRes, users, projectRoles] = await Promise.all([
    getFinanceProjects(),
    getFinanceAllocations(),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { displayName: "asc" },
      select: {
        id: true,
        displayName: true,
        firstName: true,
        lastName: true,
        employeeCode: true,
      },
    }),
    prisma.projectRole.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const projects = projectsRes.success ? projectsRes.data.projects : [];
  const employees = allocationsRes.success ? allocationsRes.data.employees : [];

  return (
    <div className="space-y-6">
      <header>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Scale className="size-5" />
          </span>
          Allocation Balancing
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Assign delivery managers and team members to projects, or rebalance
          employee allocations when they exceed 100% across projects.
        </p>
      </header>

      <FinanceAllocationsTabs
        initialProjects={projects}
        initialEmployees={employees}
        users={users}
        projectRoles={projectRoles}
      />
    </div>
  );
}
