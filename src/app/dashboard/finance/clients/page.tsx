import React from "react";
import Link from "next/link";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadClientsWorkspaceData } from "@/lib/clients/service";
import ClientManagementClient from "@/components/ClientManagementClient";
import {
  Building2,
  Coins,
  Receipt,
  FolderKanban,
  ListChecks,
  ArrowRight,
  Globe2,
  ShieldCheck,
  Scale,
  Users,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Client Management & Portfolio Governance | Finance | WorkPilot",
  description:
    "Enterprise customer accounts, multi-currency service agreements, billing model classification, and liaison governance.",
};

export default async function FinanceClientsPage() {
  await requireActionAccess("finance");

  const { clients, countries, metrics } = await loadClientsWorkspaceData();

  const totalClients = metrics.totalClients;
  const activeClients = metrics.activeClients;
  const activePercent =
    totalClients > 0 ? Math.round((activeClients / totalClients) * 100) : 0;

  const tmCount = metrics.billingModelBreakdown.timeAndMaterial;
  const fpCount = metrics.billingModelBreakdown.fixedPrice;
  const internalCount = metrics.billingModelBreakdown.internal;

  const tmPercent =
    totalClients > 0 ? Math.round((tmCount / totalClients) * 100) : 0;
  const fpPercent =
    totalClients > 0 ? Math.round((fpCount / totalClients) * 100) : 0;
  const internalPercent =
    totalClients > 0 ? Math.max(0, 100 - tmPercent - fpPercent) : 0;

  const projectAdoptionPercent =
    totalClients > 0
      ? Math.round((metrics.clientsWithActiveProjects / totalClients) * 100)
      : 0;

  const liaisonCoveragePercent =
    activeClients > 0
      ? Math.round(
          (metrics.primaryContactCoverageCount / activeClients) * 100
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* ─── Enterprise Signature Header ─── */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
              Finance · Client Portfolio &amp; Governance
            </p>
            <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <Building2 className="size-5" />
              </span>
              Client Management
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Provision and govern enterprise client accounts, multi-currency service
              agreements, cross-border jurisdictions, and primary liaison coverage.
            </p>
          </div>

          {/* Quick Cross-Module Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/finance/billing-rates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Coins className="size-3.5 text-muted-foreground" />
              <span>Billing Rates</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/billing"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <Receipt className="size-3.5 text-muted-foreground" />
              <span>Billing Workspace</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </Link>
            <Link
              href="/dashboard/finance/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs transition hover:border-primary/40 hover:bg-muted"
            >
              <FolderKanban className="size-3.5 text-muted-foreground" />
              <span>Project Assignments</span>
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

      {/* ─── Executive Telemetry & Governance Overview ─── */}
      <section
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
        style={{ animationDelay: "90ms" }}
        aria-label="Client portfolio governance metrics"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Panel 1: Billing Model Distribution */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 ring-1 ring-inset ring-sky-500/20 dark:text-sky-400">
                  <Scale className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Billing Model Classification
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Distribution of contractual billing models across all clients.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {totalClients}
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  {activePercent}% active
                </span>
              </div>
            </div>

            {/* Segmented bar */}
            <div className="mt-5 space-y-3">
              {totalClients > 0 ? (
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-sky-500 transition-[width] duration-500"
                    style={{ width: `${tmPercent}%` }}
                    title={`${tmCount} Time & Material`}
                  />
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-500"
                    style={{ width: `${fpPercent}%` }}
                    title={`${fpCount} Fixed Price`}
                  />
                  <div
                    className="h-full bg-violet-500 transition-[width] duration-500"
                    style={{ width: `${internalPercent}%` }}
                    title={`${internalCount} Internal`}
                  />
                </div>
              ) : (
                <div className="flex h-3 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  No clients registered
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-500" />
                  <span className="text-muted-foreground">T&amp;M:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {tmCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" />
                  <span className="text-muted-foreground">Fixed:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {fpCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-violet-500" />
                  <span className="text-muted-foreground">Internal:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {internalCount}
                  </span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                <span>Account Status Breakdown</span>
                <span className="font-semibold text-foreground tabular-nums">
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {activeClients}
                  </strong>{" "}
                  Active · {metrics.inactiveClients} Inactive
                </span>
              </div>
            </div>
          </div>

          {/* Panel 2: Global Jurisdiction & Project Footprint */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                  <Globe2 className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Jurisdiction &amp; Projects
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Cross-border geographic span and delivery project footprint.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {metrics.totalLinkedProjects}
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">
                  projects
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-[width] duration-500"
                  style={{ width: `${projectAdoptionPercent}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Global Reach
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums text-foreground">
                    {metrics.countryCount}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {metrics.countryCount === 1 ? "Country" : "Countries"}
                    </span>
                  </span>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Currencies
                  </span>
                  <span className="mt-0.5 block font-display text-lg font-bold tabular-nums text-foreground">
                    {metrics.currencyCount}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      Active
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Panel 3: Governance & Liaison Compliance */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 ring-1 ring-inset ring-violet-500/20 dark:text-violet-400">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Governance &amp; Liaison
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Audit and compliance policies enforcing contact integrity.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="font-semibold text-foreground">
                    Primary Liaison Readiness: {liaisonCoveragePercent}%
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {metrics.primaryContactCoverageCount} of {activeClients} active
                    clients have a designated primary liaison contact on file.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                <div>
                  <span className="font-semibold text-foreground">
                    Billing Rate Synchronization
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Projects inherit client billing models and currency by default
                    to protect invoice consistency.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Client Management Workspace ─── */}
      <section className="wp-rise" style={{ animationDelay: "140ms" }}>
        <ClientManagementClient
          initialClients={clients}
          countries={countries}
          metrics={metrics}
        />
      </section>
    </div>
  );
}
