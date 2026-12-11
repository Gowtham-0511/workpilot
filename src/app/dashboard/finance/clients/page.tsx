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
} from "lucide-react";

export const metadata = {
  title: "Client Management & Portfolio Governance | Finance | WorkPilot",
  description:
    "Enterprise customer accounts, multi-currency service agreements, billing model classification, and liaison governance.",
};

export default async function FinanceClientsPage() {
  await requireActionAccess("finance");

  const { clients, countries, metrics, billingModels } = await loadClientsWorkspaceData();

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

      {/* ─── Interactive Client Management Workspace ─── */}
      <section className="wp-rise" style={{ animationDelay: "140ms" }}>
        <ClientManagementClient
          initialClients={clients}
          countries={countries}
          metrics={metrics}
          billingModels={billingModels}
        />
      </section>
    </div>
  );
}
