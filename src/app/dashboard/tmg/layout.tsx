import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/dashboard-shell";

interface TMGLayoutProps {
  children: React.ReactNode;
}

export default async function TMGLayout({ children }: TMGLayoutProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Allow TMG, Admin, and Delivery Manager roles to view the dashboard
  const hasAccess = user.userRoles.some((ur) => {
    const roleName = ur.role.name.toLowerCase();
    return (
      roleName === "tmg" ||
      roleName === "admin" ||
      roleName === "delivery manager" ||
      roleName === "delivery_manager"
    );
  });

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      roleKey="tmg"
      userDisplayName={user.displayName}
      userRoles={user.userRoles}
    >
      {children}
    </DashboardShell>
  );
}
