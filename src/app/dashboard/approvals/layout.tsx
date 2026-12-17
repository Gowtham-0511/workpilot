import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import type { RoleKey } from "@/components/dashboard/nav-config";

interface ApprovalsLayoutProps {
  children: React.ReactNode;
}

export default async function ApprovalsLayout({
  children,
}: ApprovalsLayoutProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/session-expired");
  }

  // Resolve the user's role to decide which navigation to surface here.
  const roles = user.userRoles.map((ur) => ur.role.name.toLowerCase());
  const isDM =
    roles.includes("delivery manager") || roles.includes("delivery_manager") || roles.includes("approver");
  const isTMG = roles.includes("tmg");

  const roleKey: RoleKey = (isDM || isTMG)
    ? "approval-workspace"
    : "approvals";

  return (
    <DashboardShell
      roleKey={roleKey}
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
      hasApprovalDuties={await hasTimesheetApprovalDuties(user)}
    >
      {children}
    </DashboardShell>
  );
}
