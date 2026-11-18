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
  ListChecks,
  GitBranch,
  ArrowRight,
  ShieldCheck,
  Globe2,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";

export const metadata = {
  title: "Workforce Personnel Directory & Approver Lines | Finance | WorkPilot",
  description:
    "Enterprise employee directory, country statutory assignments, departmental alignment, and reporting lines for timesheets.",
};

export default async function FinanceUsersPage() {
  await requireActionAccess("finance");

  const { users, countries, departments, designations, roles, metrics } =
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
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Maintain employee records, country statutory profiles, departmental
              alignment, and reporting lines for timesheets and project allocations.
            </p>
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

      {/* ─── 3-Panel Executive Telemetry Bar ─── */}
      <section
        aria-label="Workforce Personnel Telemetry"
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "80ms" }}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Workforce Headcount & Active Health */}
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Workforce Headcount &amp; Health
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Active status and timesheet eligibility
                  </p>
                </div>
              </div>
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {metrics.activeCount}
                <span className="text-sm font-normal text-muted-foreground">
                  /{metrics.totalHeadcount}
                </span>
              </span>
            </div>

            {/* Health Distribution Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-medium">
                <span className="text-muted-foreground">Active Workforce Rate</span>
                <span className="font-mono text-foreground font-semibold">
                  {metrics.activeRatePercent}% Active
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="bg-emerald-500 transition-all duration-500"
                  style={{ width: `${metrics.activeRatePercent}%` }}
                  title={`Active: ${metrics.activeCount}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Active
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.activeCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  On Leave
                </p>
                <p className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                  {metrics.onLeaveCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Inactive
                </p>
                <p className="font-mono font-semibold text-muted-foreground">
                  {metrics.inactiveCount}
                </p>
              </div>
            </div>
          </div>

          {/* Panel 2: Global Statutory & Departmental Footprint */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Globe2 className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Statutory &amp; Departmental Spread
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Multi-country legal entities and job families
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {metrics.countriesCount}
                </span>
                <span className="text-xs text-muted-foreground ml-1">
                  Countries
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <span className="text-[9px] uppercase font-mono text-muted-foreground block">
                  Countries
                </span>
                <span className="font-mono font-bold text-foreground text-sm mt-0.5 block">
                  {metrics.countriesCount}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <span className="text-[9px] uppercase font-mono text-muted-foreground block">
                  Departments
                </span>
                <span className="font-mono font-bold text-foreground text-sm mt-0.5 block">
                  {metrics.departmentsCount}
                </span>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                <span className="text-[9px] uppercase font-mono text-muted-foreground block">
                  Designations
                </span>
                <span className="font-mono font-bold text-foreground text-sm mt-0.5 block">
                  {metrics.designationsCount}
                </span>
              </div>
            </div>

            <div className="pt-1 border-t border-border/60 text-[11px] text-muted-foreground flex items-center justify-between">
              <span>Operating Organizations:</span>
              <span className="font-mono font-semibold text-foreground">
                {departments.length} Functional Groups
              </span>
            </div>
          </div>

          {/* Panel 3: Supervisory & Approver Line Governance */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Briefcase className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Supervisory &amp; Approver Lines
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Direct managers for timesheet sign-offs
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {metrics.assignedManagerCount}
                  <span className="text-sm font-normal text-muted-foreground">
                    /{metrics.totalHeadcount}
                  </span>
                </span>
                <p className="text-[10px] uppercase font-mono text-muted-foreground">
                  {metrics.managerCoveragePercent}% Covered
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  {metrics.unassignedManagerCount > 0 ? (
                    <AlertTriangle className="size-3.5 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="size-3.5 text-emerald-500" />
                  )}
                  <span>Approval Line Status</span>
                </span>
                <span
                  className={`font-semibold ${
                    metrics.unassignedManagerCount > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {metrics.unassignedManagerCount > 0
                    ? `${metrics.unassignedManagerCount} Need Manager`
                    : "100% Assigned"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Active reporting managers are required for weekly timesheet routing and approvals.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Assigned Lines
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.assignedManagerCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Approver Coverage
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.managerCoveragePercent}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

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
