import React from "react";
import { prisma } from "../../../../lib/prisma";
import { getBillingRates } from "../../../../actions/finance";
import BillingRatesClient from "../../../../components/BillingRatesClient";
import { Receipt, Coins } from "lucide-react";

export default async function FinanceBillingRatesPage() {
  const [ratesRes, projects, projectRoles, currencies, projectMembers] = await Promise.all([
    getBillingRates(),
    prisma.project.findMany({
      where: { isActive: true },
      include: {
        client: true,
        deliveryManager: {
          select: {
            id: true,
            displayName: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { projectCode: "asc" },
    }),
    prisma.projectRole.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.currency.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    }),
    prisma.projectMember.findMany({
      where: { isActive: true },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        projectRole: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { user: { firstName: "asc" } },
    }),
  ]);

  const initialRates = ratesRes.success && ratesRes.data ? ratesRes.data : [];

  const serializedProjects = projects.map((p) => ({
    id: p.id,
    name: p.name,
    projectCode: p.projectCode,
    client: p.client ? { name: p.client.name } : undefined,
  }));

  const serializedProjectRoles = projectRoles.map((r) => ({
    id: r.id,
    name: r.name,
  }));

  const serializedCurrencies = currencies.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    symbol: c.symbol,
  }));

  // Build complete list of project participants (Members + Delivery Manager / Approver)
  const memberList: Array<{
    id: string;
    projectId: string;
    userId: string;
    userName: string;
    userEmail: string;
    projectRoleId: string;
    projectRoleName: string;
  }> = [];

  const seenProjectUser = new Set<string>();

  // 1. Add assigned project members
  projectMembers.forEach((m) => {
    const key = `${m.projectId}_${m.userId}`;
    seenProjectUser.add(key);
    memberList.push({
      id: m.id,
      projectId: m.projectId,
      userId: m.userId,
      userName: m.user.displayName || `${m.user.firstName} ${m.user.lastName}`,
      userEmail: m.user.email,
      projectRoleId: m.projectRoleId,
      projectRoleName: m.projectRole.name,
    });
  });

  // 2. Add Project Delivery Manager / Approver if not already in member list
  projects.forEach((p) => {
    if (p.deliveryManager) {
      const key = `${p.id}_${p.deliveryManager.id}`;
      if (!seenProjectUser.has(key)) {
        seenProjectUser.add(key);
        memberList.push({
          id: `dm_${p.id}_${p.deliveryManager.id}`,
          projectId: p.id,
          userId: p.deliveryManager.id,
          userName: `${p.deliveryManager.displayName || `${p.deliveryManager.firstName} ${p.deliveryManager.lastName}`} (Approver / DM)`,
          userEmail: p.deliveryManager.email,
          projectRoleId: "",
          projectRoleName: "Delivery Manager / Approver",
        });
      }
    }
  });

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Coins className="size-5" />
          </span>
          Billing Rate Cards
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Define and manage time-bracketed hourly billing rates by project and role for client invoicing runs.
        </p>
      </header>

      <BillingRatesClient
        initialRates={initialRates}
        projects={serializedProjects}
        projectRoles={serializedProjectRoles}
        projectMembers={memberList}
        currencies={serializedCurrencies}
      />
    </div>
  );
}
