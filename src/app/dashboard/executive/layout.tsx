import React from "react";
import { hasTimesheetApprovalDuties } from "@/lib/timesheets/approvalService";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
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

  // Authorize: Admin, Finance, Delivery Manager, or Designation Level <= 3
  const roles = user.userRoles.map((ur) => ur.role.name.toLowerCase());
  const isDM = roles.includes("delivery manager") || roles.includes("delivery_manager");
  const isFinance = roles.includes("finance");
  const isAdmin = roles.includes("admin");
  const isVPOrPracticeHead = (user.designation?.level ?? 9) <= 3 || 
    user.designation?.name.toLowerCase().includes("practice") ||
    user.designation?.name.toLowerCase().includes("president") ||
    user.designation?.name.toLowerCase().includes("director");

  const hasAccess = isAdmin || isFinance || isDM || isVPOrPracticeHead;

  if (!hasAccess) {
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
