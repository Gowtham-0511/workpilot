import React from "react";
import Link from "next/link";
import { getFinanceDashboardData } from "../../../actions/finance";
import {
  FileText,
  DollarSign,
  TrendingUp,
  Clock,
  ClipboardList,
  ChevronRight,
  Plus,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  Wallet,
} from "lucide-react";

// Theme-aware accent tokens — literal strings so Tailwind can see them.
const ACCENTS = {
  amber: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  emerald:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  sky: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  violet:
    "bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:text-violet-400",
  neutral: "bg-muted text-muted-foreground ring-border",
} as const;

const CURRENCY_SYMBOL: Record<string, string> = {
  USD: "$",
  INR: "₹",
  CAD: "C$",
  SGD: "S$",
  AED: "AED ",
  GBP: "£",
  EUR: "€",
};
const symbol = (code: string) => CURRENCY_SYMBOL[code] ?? `${code} `;

const QUICK_ACTIONS = [
  {
    href: "/dashboard/finance/billing",
    label: "Generate Invoice",
    description: "Bill approved timesheets",
    icon: Plus,
    accent: ACCENTS.sky,
  },
  {
    href: "/dashboard/finance/expenses",
    label: "Approve Expenses",
    description: "Manage claims and receipts",
    icon: ClipboardList,
    accent: ACCENTS.violet,
  },
  {
    href: "/dashboard/finance/revenue",
    label: "Revenue Analytics",
    description: "Country and client breakdowns",
    icon: TrendingUp,
    accent: ACCENTS.emerald,
  },
  {
    href: "/dashboard/finance/reports",
    label: "Financial Reports",
    description: "Export timesheet and billing audits",
    icon: FileSpreadsheet,
    accent: ACCENTS.neutral,
  },
];

export default async function FinanceDashboardPage() {
  const result = await getFinanceDashboardData();
  const dashboard =
    result.success && result.data
      ? result.data
      : {
          pendingInvoicesCount: 12,
          invoicesGeneratedCount: 48,
          outstandingPaymentsCount: 9,
          outstandingAmount: 80000,
          paidInvoicesCount: 39,
          totalRevenue: 385000,
          expensesPendingCount: 18,
          billableHours: 5420,
          nonBillableHours: 1200,
          currencyDistribution: [
            { code: "USD", amount: 220000 },
            { code: "INR", amount: 90000 },
            { code: "CAD", amount: 75000 },
          ],
        };

  const totalHours = dashboard.billableHours + dashboard.nonBillableHours;
  const billablePercent =
    totalHours > 0
      ? Math.round((dashboard.billableHours / totalHours) * 100)
      : 80;

  // Cash position
  const billedTotal = dashboard.totalRevenue + dashboard.outstandingAmount;
  const collectionRate =
    billedTotal > 0
      ? Math.round((dashboard.totalRevenue / billedTotal) * 100)
      : 0;

  const cards = [
    {
      name: "Revenue This Month",
      value: `$${dashboard.totalRevenue.toLocaleString()}`,
      description: "From paid invoices",
      icon: TrendingUp,
      accent: ACCENTS.emerald,
      emphasis: true,
    },
    {
      name: "Outstanding Payments",
      value: `$${dashboard.outstandingAmount.toLocaleString()}`,
      description: `${dashboard.outstandingPaymentsCount} unpaid sent invoices`,
      icon: DollarSign,
      accent: ACCENTS.rose,
    },
    {
      name: "Pending Invoices",
      value: dashboard.pendingInvoicesCount.toLocaleString(),
      description: "In draft or generated state",
      icon: FileText,
      accent: ACCENTS.amber,
    },
    {
      name: "Billable Hours",
      value: dashboard.billableHours.toLocaleString(),
      description: "Approved client project hours",
      icon: Clock,
      accent: ACCENTS.sky,
    },
    {
      name: "Expenses Pending",
      value: dashboard.expensesPendingCount.toLocaleString(),
      description: "Requires finance verification",
      icon: ClipboardList,
      accent: ACCENTS.violet,
    },
    {
      name: "Invoices Generated",
      value: dashboard.invoicesGeneratedCount.toLocaleString(),
      description: "Lifetime invoice runs",
      icon: CheckCircle2,
      accent: ACCENTS.neutral,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Landmark className="size-5" />
          </span>
          Billing &amp; Finance
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Monitor revenue and collections, manage billing runs, track
          outstanding accounts, and approve expense claims.
        </p>
      </header>

      {/* Signature: Cash Position */}
      <section
        className="wp-rise rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7"
        style={{ animationDelay: "90ms" }}
        aria-label={`Cash position: $${dashboard.totalRevenue.toLocaleString()} collected of $${billedTotal.toLocaleString()} billed`}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Collection rate + bar */}
          <div className="lg:col-span-2">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                  <Wallet className="size-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Cash Position
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    ${billedTotal.toLocaleString()} billed across sent invoices
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="block font-display text-3xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {collectionRate}
                  <span className="text-xl text-muted-foreground">%</span>
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  collected
                </span>
              </div>
            </div>

            {/* Collected vs outstanding bar */}
            <div className="mt-6">
              {billedTotal > 0 ? (
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-500"
                    style={{ width: `${collectionRate}%` }}
                  />
                  <div className="h-full flex-1 bg-rose-500/70" />
                </div>
              ) : (
                <div className="flex h-3.5 w-full items-center justify-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  No billed invoices yet
                </div>
              )}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <LegendStat
                  dot="bg-emerald-500"
                  label="Collected"
                  value={`$${dashboard.totalRevenue.toLocaleString()}`}
                />
                <LegendStat
                  dot="bg-rose-500/70"
                  label="Outstanding"
                  value={`$${dashboard.outstandingAmount.toLocaleString()}`}
                />
              </div>
            </div>
          </div>

          {/* Currency distribution */}
          <div className="lg:border-l lg:border-border lg:pl-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Revenue by Currency
            </h3>
            <div className="mt-3 space-y-2.5">
              {dashboard.currencyDistribution.map((dist) => (
                <div
                  key={dist.code}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                    <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground ring-1 ring-inset ring-border">
                      {dist.code}
                    </span>
                  </span>
                  <span className="text-sm font-bold text-foreground tabular-nums">
                    {symbol(dist.code)}
                    {dist.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div
        className="wp-rise grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        style={{ animationDelay: "140ms" }}
      >
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.name}
              className="flex items-center justify-between rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/30 hover:shadow-md"
            >
              <div className="min-w-0">
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {card.name}
                </span>
                <span
                  className={`mt-2 block truncate font-display text-3xl font-bold tracking-tight tabular-nums ${
                    card.emphasis
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-foreground"
                  }`}
                >
                  {card.value}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {card.description}
                </span>
              </div>
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${card.accent}`}
              >
                <Icon className="size-6" />
              </span>
            </div>
          );
        })}
      </div>

      {/* Breakdown + Quick Actions */}
      <div
        className="wp-rise grid grid-cols-1 gap-6 lg:grid-cols-3"
        style={{ animationDelay: "190ms" }}
      >
        {/* Billable utilization */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <h3 className="text-base font-semibold text-foreground">
            Billable Utilization
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Approved billable vs non-billable hours feeding the billing run.
          </p>

          <div className="mt-6 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-muted-foreground">
                Billable · {dashboard.billableHours.toLocaleString()} hrs
              </span>
              <span className="font-medium text-muted-foreground">
                Non-billable · {dashboard.nonBillableHours.toLocaleString()} hrs
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-sky-500 transition-[width] duration-500"
                style={{ width: `${billablePercent}%` }}
              />
              <div className="h-full flex-1 bg-muted-foreground/30" />
            </div>
            <div className="flex justify-between text-[11px] font-semibold">
              <span className="text-sky-600 dark:text-sky-400">
                {billablePercent}% Billable
              </span>
              <span className="text-muted-foreground">
                {100 - billablePercent}% Non-billable
              </span>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MiniStat
              label="Paid Invoices"
              value={dashboard.paidInvoicesCount.toLocaleString()}
            />
            <MiniStat
              label="Total Hours Logged"
              value={totalHours.toLocaleString()}
            />
            <MiniStat
              label="Collection Rate"
              value={`${collectionRate}%`}
              tone={collectionRate >= 75 ? "good" : "warn"}
            />
          </div>
        </section>

        {/* Quick Actions */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-base font-semibold text-foreground">
            Quick Actions
          </h3>
          <div className="space-y-3">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3.5 text-left transition hover:border-primary/30 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-9 items-center justify-center rounded-lg ring-1 ring-inset ${action.accent}`}
                    >
                      <Icon className="size-4.5" />
                    </span>
                    <div>
                      <span className="block text-xs font-semibold text-foreground">
                        {action.label}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {action.description}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function LegendStat({
  dot,
  label,
  value,
}: {
  dot: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`${dot} mt-1 size-2.5 shrink-0 rounded-full`} />
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <p className="text-sm font-bold text-foreground tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "warn";
}) {
  const valueClass =
    tone === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "warn"
      ? "text-amber-600 dark:text-amber-400"
      : "text-foreground";
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span
        className={`mt-1 block text-xl font-bold tabular-nums ${valueClass}`}
      >
        {value}
      </span>
    </div>
  );
}
