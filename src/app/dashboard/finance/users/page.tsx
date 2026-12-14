import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadUsersWorkspaceData } from "@/lib/users/service";
import FinanceUsersClient from "@/components/FinanceUsersClient";
import {
  Users,
  FolderKanban,
  Building2,
  Coins,
  GitBranch,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";

export const metadata = {
  title: "Workforce Personnel Directory & Approver Lines | Finance | WorkPilot",
  description:
    "Enterprise employee directory, country statutory assignments, departmental alignment, and reporting lines for timesheets.",
};

export default async function FinanceUsersPage() {
  await requireActionAccess("finance");

  const { users, countries, departments, designations, roles } =
    await loadUsersWorkspaceData();

  return (
    <div className="space-y-8">
      {/* ─── Enterprise Signature Header ─── */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
              Finance · Workforce Personnel Directory &amp; Approver Lines
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <Users className="size-5" />
              </span>
              User Management
            </h1>
          </div>

          {/* Quick Cross-Module Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/finance/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <FolderKanban className="size-3.5 text-muted-foreground" />
              <span>Projects Portfolio</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/allocations"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Building2 className="size-3.5 text-muted-foreground" />
              <span>Allocations</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/billing-rates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Coins className="size-3.5 text-muted-foreground" />
              <span>Billing Rates</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/workflows"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <GitBranch className="size-3.5 text-muted-foreground" />
              <span>Workflows</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/lookups"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <span>Master Lookups</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Interactive Finance Users Client ─── */}
      <FinanceUsersClient
        initialUsers={users}
        countries={countries}
        departments={departments}
        designations={designations}
        roles={roles}
      />
    </div>
  );
}
