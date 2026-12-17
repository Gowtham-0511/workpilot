import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadLookupsWorkspaceData } from "@/lib/lookups/service";
import { resolveLookupSection } from "@/lib/lookups/rules";
import LookupsManagementClient from "@/components/LookupsManagementClient";
import {
  Database,
  FolderKanban,
  Scale,
  Coins,
  ListChecks,
  GitBranch,
  ArrowRight,
} from "lucide-react";

export const metadata = {
  title: "Master Data & Reference Lookups | Finance | Chronos",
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
    billingModels,
  } = await loadLookupsWorkspaceData();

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
        initialBillingModels={billingModels}
        initialSection={resolveLookupSection(section)}
      />
    </div>
  );
}
