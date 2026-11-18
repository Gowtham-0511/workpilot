import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadLookupsWorkspaceData } from "@/lib/lookups/service";
import LookupsManagementClient from "@/components/LookupsManagementClient";
import {
  Database,
  FolderKanban,
  Building2,
  Scale,
  Coins,
  ListChecks,
  GitBranch,
  ArrowRight,
  ShieldCheck,
  Globe2,
  Heart,
  SlidersHorizontal,
  Layers,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

export const metadata = {
  title: "Master Data & Reference Lookups | Finance | WorkPilot",
  description:
    "Enterprise reference tables: country leave types, global currency exchange rates, shift models, work locations, timesheet categories, and project roles.",
};

export default async function FinanceLookupsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  await requireActionAccess("finance");
  const { section } = await searchParams;

  const {
    leaveTypes,
    currencies,
    countries,
    shifts,
    locations,
    categories,
    projectRoles,
    metrics,
  } = await loadLookupsWorkspaceData();

  const activePercent = metrics.activeRatePercent;

  return (
    <div className="space-y-8">
      {/* ─── Enterprise Signature Header ─── */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
              Finance · Master Reference Data &amp; System Lookups
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <Database className="size-5" />
              </span>
              Master Data &amp; Lookups
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Configure global currency exchange rates, country leave types, operational shift models, work locations, timesheet categories, and project roles.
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
              <Scale className="size-3.5 text-muted-foreground" />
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
              href="/dashboard/finance/tasks"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <ListChecks className="size-3.5 text-muted-foreground" />
              <span>Task Catalog</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </header>

      {/* ─── 3-Panel Executive Telemetry Bar ─── */}
      <section
        aria-label="Master Reference Data Telemetry"
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "80ms" }}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Master Lookups Governance */}
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Master Catalogs Governance
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Active reference options across all 6 tables
                  </p>
                </div>
              </div>
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {metrics.activeLookupsCount}
                <span className="text-sm font-normal text-muted-foreground">
                  /{metrics.totalLookupsCount}
                </span>
              </span>
            </div>

            {/* Segmented Active Catalog Rate */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-medium">
                <span className="text-muted-foreground">Active Catalog Rate</span>
                <span className="font-mono text-foreground font-semibold">
                  {activePercent}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="bg-emerald-500 transition-all duration-500"
                  style={{ width: `${activePercent}%` }}
                  title={`Active: ${metrics.activeLookupsCount}`}
                />
                <div
                  className="bg-muted-foreground/30 transition-all duration-500"
                  style={{ width: `${100 - activePercent}%` }}
                  title={`Inactive: ${metrics.inactiveLookupsCount}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Active
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {metrics.activeLookupsCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Inactive
                </p>
                <p className="font-mono font-semibold text-muted-foreground">
                  {metrics.inactiveLookupsCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Total Lookups
                </p>
                <p className="font-mono font-semibold text-primary">
                  {metrics.totalLookupsCount}
                </p>
              </div>
            </div>
          </div>

          {/* Panel 2: Global Currencies & Multi-Country Policies */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Coins className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Currencies &amp; Multi-Country
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Exchange rates and national leave models
                  </p>
                </div>
              </div>
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {metrics.currenciesCount}
                <span className="text-sm font-normal text-muted-foreground">
                  &nbsp;Currencies
                </span>
              </span>
            </div>

            <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Globe2 className="size-3.5 text-blue-500" />
                  <span>Country Leave Models</span>
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {metrics.leaveTypesCount} Types
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Leave entitlement policies mapped by legal employment jurisdiction.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Active Currencies
                </p>
                <p className="font-mono font-semibold text-foreground">
                  {metrics.activeCurrenciesCount} active
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
                  Paid Leave Types
                </p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {leaveTypes.filter((l) => l.isPaid).length} paid
                </p>
              </div>
            </div>
          </div>

          {/* Panel 3: Operational Workforce Reference */}
          <div className="space-y-4 lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <SlidersHorizontal className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Workforce Operational Lookups
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Shifts, locations, categories &amp; project roles
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {metrics.shiftsCount +
                    metrics.locationsCount +
                    metrics.categoriesCount +
                    metrics.projectRolesCount}
                </span>
                <p className="text-[10px] uppercase font-mono text-muted-foreground">
                  Operational Items
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 pt-1 text-center">
              <div className="rounded-lg border border-border/60 bg-card p-2">
                <p className="text-[9px] uppercase font-mono text-muted-foreground">
                  Shifts
                </p>
                <p className="font-mono font-bold text-foreground mt-0.5">
                  {metrics.shiftsCount}
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-card p-2">
                <p className="text-[9px] uppercase font-mono text-muted-foreground">
                  Locations
                </p>
                <p className="font-mono font-bold text-foreground mt-0.5">
                  {metrics.locationsCount}
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-card p-2">
                <p className="text-[9px] uppercase font-mono text-muted-foreground">
                  Categories
                </p>
                <p className="font-mono font-bold text-foreground mt-0.5">
                  {metrics.categoriesCount}
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-card p-2">
                <p className="text-[9px] uppercase font-mono text-muted-foreground">
                  Roles
                </p>
                <p className="font-mono font-bold text-primary mt-0.5">
                  {metrics.projectRolesCount}
                </p>
              </div>
            </div>

            <div className="pt-1 border-t border-border/60 text-[11px] text-muted-foreground flex items-center justify-between">
              <span>Delivery Roles &amp; Allocations:</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {metrics.activeProjectRolesCount} Active Roles
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Lookups Client Component ─── */}
      <LookupsManagementClient
        key={section ?? "leave"}
        initialLeaveTypes={leaveTypes}
        initialCurrencies={currencies}
        countries={countries}
        initialShifts={shifts}
        initialLocations={locations}
        initialCategories={categories}
        initialProjectRoles={projectRoles}
        initialSection={
          section === "projectRoles" || section === "projectRole"
            ? "projectRole"
            : section === "currency"
              ? "currency"
              : section === "shift"
                ? "shift"
                : section === "location"
                  ? "location"
                  : section === "category"
                    ? "category"
                    : "leave"
        }
      />
    </div>
  );
}
