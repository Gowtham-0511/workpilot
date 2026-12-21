import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getPendingApprovals, getDMOverdueTimesheets } from "@/actions/dm";
import { activeProjectLeadershipScope } from "@/lib/projects/repository";
import { prisma } from "@/lib/prisma";
import DMApprovalsClient from "@/components/DMApprovalsClient";

export default async function DMApprovalsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // Pending and overdue timesheets plus the filter options all load together.
  // Filter employees are matched through the project relation, so they no
  // longer wait for the project list.
  const [pendingRes, overdueRes, projects, allocations] = await Promise.all([
    getPendingApprovals(user.id),
    getDMOverdueTimesheets(user.id),
    prisma.project.findMany({
      where: {
        ...activeProjectLeadershipScope(user.id),
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.employeeAllocation.findMany({
      where: {
        project: activeProjectLeadershipScope(user.id),
        employeeId: { not: user.id },
        isActive: true,
      },
      include: {
        employee: true,
      },
      orderBy: {
        employee: {
          firstName: "asc",
        },
      },
    }),
  ]);

  const initialTimesheets = pendingRes.success && pendingRes.data ? pendingRes.data : [];
  const initialOverdue = overdueRes.success && overdueRes.data ? overdueRes.data : [];


  const employeeMap = new Map();
  allocations.forEach((a) => {
    employeeMap.set(a.employee.id, {
      id: a.employee.id,
      displayName: `${a.employee.firstName} ${a.employee.lastName}`,
    });
  });
  const employees = Array.from(employeeMap.values());

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Delivery Management · Timesheets & Compliance
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Approval & Submission Workspace
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Review pending timesheet hour submissions and track overdue or missing timesheets across your project teams.
        </p>
      </header>

      <DMApprovalsClient
        initialTimesheets={initialTimesheets}
        initialOverdueTimesheets={initialOverdue}
        projects={projects}
        employees={employees}
        approverId={user.id}
      />
    </div>
  );
}
