import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default async function AdminLayout({ children }: AdminLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/session-expired");
  }

  // Check if the user has 'admin' role
  const isAdmin = user.userRoles.some(
    (ur) => ur.role.name.toLowerCase() === "admin"
  );

  if (!isAdmin) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="admin"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
      hasApprovalDuties={await hasTimesheetApprovalDuties(user)}
    >
      {children}
    </DashboardShell>
  );
}
