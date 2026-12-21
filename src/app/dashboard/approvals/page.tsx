import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getPendingApprovals } from "@/actions/approvals";
import { prisma } from "@/lib/prisma";
import UniversalApprovalsClient from "@/components/UniversalApprovalsClient";
import { CheckSquare, History, CalendarRange } from "lucide-react";
import Link from "next/link";

export default async function UniversalApprovalsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // The inbox and the delegation dropdown's user list load together.
  const [approvalsRes, otherUsers] = await Promise.all([getPendingApprovals(user.id), prisma.user.findMany({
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
  const initialApprovals = approvalsRes.success && approvalsRes.data ? approvalsRes.data : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Delivery Management · Approvals
          </p>
          <h1 className="mt-2 flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <CheckSquare className="size-7 text-primary" />
            Approval Center
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            One unified inbox for timesheets, leave, expenses, resource requests, and release
            approvals.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard/approvals/delegation"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <CalendarRange className="size-4 text-primary" />
            Delegate
          </Link>
          <Link
            href="/dashboard/approvals/history"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <History className="size-4 text-primary" />
            History
          </Link>
        </div>
      </header>

      <UniversalApprovalsClient
        initialApprovals={initialApprovals}
        otherUsers={otherUsers}
        currentUserId={user.id}
      />
    </div>
  );
}
