import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AllocationStatus } from "@/generated/prisma";
import DMReleaseClient from "@/components/DMReleaseClient";

interface ReleasePageProps {
  searchParams: Promise<{
    employeeId?: string;
    projectId?: string;
  }>;
}

export default async function DMReleasePage({ searchParams }: ReleasePageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { employeeId, projectId } = await searchParams;

  // 1. Fetch DM's projects
  const projects = await prisma.project.findMany({
    where: {
      deliveryManagerId: user.id,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  const projectIds = projects.map(p => p.id);

  // 2. Fetch unique employees currently allocated to these projects
  const allocations = await prisma.employeeAllocation.findMany({
    where: {
      projectId: { in: projectIds },
      isActive: true,
      allocationStatus: AllocationStatus.PROJECT,
    },
    include: {
      employee: true,
    },
    orderBy: {
      employee: {
        firstName: "asc",
      },
    },
  });

  const employeeMap = new Map();
  allocations.forEach(a => {
    employeeMap.set(a.employee.id, {
      id: a.employee.id,
      name: `${a.employee.firstName} ${a.employee.lastName}`,
    });
  });
  const employees = Array.from(employeeMap.values());

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Delivery Management · Roll-off
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Release Resource
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Roll off employees from active project allocations. Releasing a resource automatically
          returns them to the TMG bench.
        </p>
      </header>

      <DMReleaseClient
        employees={employees}
        projects={projects}
        preselectedEmployeeId={employeeId}
        preselectedProjectId={projectId}
      />
    </div>
  );
}
