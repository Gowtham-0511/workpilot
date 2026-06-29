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
    redirect("/login");
  }

  // Allow Delivery Manager, TMG, and Admin roles to view the dashboard
  const hasAccess = user.userRoles.some((ur) => {
    const roleName = ur.role.name.toLowerCase();
    return (
      roleName === "delivery manager" ||
      roleName === "delivery_manager" ||
      roleName === "approver" ||
      roleName === "tmg" ||
      roleName === "admin"
    );
  });

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="approval-workspace"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
    >
      {children}
    </DashboardShell>
  );
}
