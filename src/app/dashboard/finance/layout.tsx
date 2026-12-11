import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";

export default async function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/session-expired");
  }

  // Ensure user has Finance role (case-insensitive checks)
  const userRoles = user.userRoles || [];
  const hasFinanceRole = userRoles.some(
    (ur) => ur.role.name.toLowerCase() === "finance"
  );

  if (!hasFinanceRole) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="finance"
      userDisplayName={user.displayName}
      userRoles={userRoles}
      hasApprovalDuties={await hasTimesheetApprovalDuties(user)}
    >
      {children}
    </DashboardShell>
  );
}
