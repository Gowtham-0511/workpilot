import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";

interface DeliveryManagerLayoutProps {
  children: React.ReactNode;
}

export default async function DeliveryManagerLayout({
  children,
}: DeliveryManagerLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/session-expired");
  }

  // Only users with approval duties may use the approval workspace.
  if (!(await hasTimesheetApprovalDuties(user))) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="approval-workspace"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
      hasApprovalDuties
    >
      {children}
    </DashboardShell>
  );
}
