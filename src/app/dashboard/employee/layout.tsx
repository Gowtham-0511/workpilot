import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";

interface EmployeeLayoutProps {
  children: React.ReactNode;
}

export default async function EmployeeLayout({
  children,
}: EmployeeLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/session-expired");
  }

  // Allow Employee and Admin roles to view the dashboard
  const hasAccess = user.userRoles.some((ur) => {
    const roleName = ur.role.name.toLowerCase();
    return roleName === "employee" || roleName === "admin";
  });

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="employee"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
      hasApprovalDuties={await hasTimesheetApprovalDuties(user)}
    >
      {children}
    </DashboardShell>
  );
}
