import React from "react";
import BackToApprovalsLink from "@/components/approvals/BackToApprovalsLink";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DelegationClient from "@/components/DelegationClient";
import { CalendarRange } from "lucide-react";

export default async function DelegationPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // Get active delegations configured by the user
  const [activeDelegations, users] = await Promise.all([prisma.approvalDelegation.findMany({
    where: {
      delegatorId: user.id
    },
    orderBy: {
      createdAt: "desc"
    }
  }), prisma.user.findMany({
    where: {
      id: { not: user.id },
      isActive: true
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      displayName: true
    },
    orderBy: {
      firstName: "asc"
    }
  })]);

  // Delegatees may be inactive, so they are not always in `users`: load their names in one query.
  const delegatees = await prisma.user.findMany({
    where: { id: { in: [...new Set(activeDelegations.map((d) => d.delegateeId))] } },
    select: { id: true, displayName: true }
  });
  const delegateeNames = new Map(delegatees.map((delegatee) => [delegatee.id, delegatee.displayName]));
  const serializedDelegations = activeDelegations.map((d) => ({
    id: d.id,
    delegateeName: delegateeNames.get(d.delegateeId) || "Unknown",
    fromDate: d.fromDate,
    toDate: d.toDate,
    isActive: d.isActive
  }));

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col gap-2">
        <BackToApprovalsLink />
        <h1 className="text-3xl font-extrabold text-white tracking-tight sm:text-4xl bg-gradient-to-r from-blue-400 via-indigo-200 to-white bg-clip-text text-transparent flex items-center gap-3">
          <CalendarRange className="h-9 w-9 text-blue-400" />
          Approval Delegation
        </h1>
        <p className="text-sm text-slate-400">
          Delegate your approval authority to a team member during your absence.
        </p>
      </div>

      <DelegationClient 
        delegations={serializedDelegations} 
        users={users} 
        delegatorId={user.id} 
      />
    </div>
  );
}
