import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
import { canAccessAction } from "../../../lib/auth/actionPolicy";
import DashboardShell from "../../../components/dashboard/dashboard-shell";

export default async function ExecutiveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/session-expired");
  }

  // Same rule as the executive server actions, so the pages and their data cannot drift apart.
  if (!canAccessAction(user, "executive")) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="executive"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
      hasApprovalDuties={await hasTimesheetApprovalDuties(user)}
    >
      {children}
    </DashboardShell>
  );
}
