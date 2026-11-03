"use client";

import React, { useState, useTransition } from "react";
import { generateInvoice, getUninvoicedBilling, BillingCadence } from "../actions/finance";
import {
  Receipt,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  User,
  Calendar,
  Filter,
} from "lucide-react";

interface BillingItem {
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
  periodKey?: string;
  periodLabel?: string;
  weekStart: string;
  billableHours: number;
  hourlyRate: number;
  totalAmount: number;
  currencyCode: string;
  currencyId: string;
  entries: {
    id: string;
    employeeId: string;
    employeeName: string;
    hours: number;
    rate: number;
    amount: number;
  }[];
}

interface BillingWorkspaceClientProps {
  initialBillingItems: BillingItem[];
}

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

export default function BillingWorkspaceClient({
  initialBillingItems,
}: BillingWorkspaceClientProps) {
  const [billingItems, setBillingItems] =
    useState<BillingItem[]>(initialBillingItems);
  const [cadence, setCadence] = useState<BillingCadence>("WEEKLY");
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(1); // 1st of current month
    return d.toISOString().split("T")[0];
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    return new Date().toISOString().split("T")[0];
  });

  const [isPending, startTransition] = useTransition();
  const [isSwitchingCadence, setIsSwitchingCadence] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (key: string) => {
    setExpandedRows((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCadenceChange = (
    newCadence: BillingCadence,
    overrideStart?: string,
    overrideEnd?: string
  ) => {
    setCadence(newCadence);
    setIsSwitchingCadence(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    const start = overrideStart !== undefined ? overrideStart : customStartDate;
    const end = overrideEnd !== undefined ? overrideEnd : customEndDate;

    startTransition(async () => {
      const res = await getUninvoicedBilling(newCadence, start, end);
      if (res.success && res.data) {
        setBillingItems(res.data);
      } else {
        setErrorMessage(res.error || "Failed to load billing for selected cadence.");
      }
      setIsSwitchingCadence(false);
    });
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    handleCadenceChange("CUSTOM", customStartDate, customEndDate);
  };

  const handleGenerateInvoice = async (item: BillingItem) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    const itemKey = item.periodKey || item.weekStart;
    setPendingKey(`${item.clientId}-${item.projectId}-${itemKey}`);

    const itemsToBill = item.entries.map((entry) => ({
      timesheetEntryId: entry.id,
      employeeId: entry.employeeId,
      hours: entry.hours,
      rate: entry.rate,
      amount: entry.amount,
    }));

    startTransition(async () => {
      const res = await generateInvoice(
        item.clientId,
        item.projectId,
        item.weekStart,
        item.currencyId,
        itemsToBill
      );

      if (res.success && res.data) {
        setSuccessMessage(
          `Invoice ${res.data.invoiceNumber} generated for ${item.clientName}.`
        );
        setBillingItems((prev) =>
          prev.filter(
            (b) =>
              !(
                b.clientId === item.clientId &&
                b.projectId === item.projectId &&
                (b.periodKey === item.periodKey || b.weekStart === item.weekStart)
              )
          )
        );
      } else {
        setErrorMessage(res.error || "Failed to generate invoice.");
      }
      setPendingKey(null);
    });
  };

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="size-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="size-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Billing Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-4 border-b border-border p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Pending Invoice Runs
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Calculated automatically from submitted and approved timesheets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Daily / Weekly / Monthly / Date-to-Date Toggle Buttons */}
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => handleCadenceChange("DAILY")}
                  disabled={isSwitchingCadence}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    cadence === "DAILY"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Daily Runs
                </button>
                <button
                  type="button"
                  onClick={() => handleCadenceChange("WEEKLY")}
                  disabled={isSwitchingCadence}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    cadence === "WEEKLY"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Weekly Runs
                </button>
                <button
                  type="button"
                  onClick={() => handleCadenceChange("MONTHLY")}
                  disabled={isSwitchingCadence}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    cadence === "MONTHLY"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Monthly Runs
                </button>
                <button
                  type="button"
                  onClick={() => handleCadenceChange("CUSTOM")}
                  disabled={isSwitchingCadence}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    cadence === "CUSTOM"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Date-to-Date
                </button>
              </div>

              <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                {billingItems.length}{" "}
                {billingItems.length === 1 ? "Run" : "Runs"} available
              </span>
            </div>
          </div>

          {/* Date Range Selector when Date-to-Date is selected */}
          {cadence === "CUSTOM" && (
            <form
              onSubmit={handleApplyCustomRange}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-muted/20 p-3 pt-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Calendar className="size-4 text-primary" />
                <span>Custom Date Range:</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-muted-foreground">From:</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground shadow-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-muted-foreground">To:</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground shadow-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <button
                type="submit"
                disabled={isSwitchingCadence}
                className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
              >
                {isSwitchingCadence ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Filter className="size-3.5" />
                )}
                Apply Filter
              </button>
            </form>
          )}
        </div>

        {billingItems.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <h4 className="text-sm font-semibold text-foreground">
              No pending billing runs
            </h4>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              All approved timesheet hours are already invoiced, or no approved
              work was logged for this period.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Client / Project</th>
                  <th className="p-4">
                    {cadence === "DAILY"
                      ? "Billing Date"
                      : cadence === "MONTHLY"
                      ? "Billing Month"
                      : cadence === "CUSTOM"
                      ? "Date Range"
                      : "Billing Week"}
                  </th>
                  <th className="p-4 text-right">Billable Hours</th>
                  <th className="p-4 text-right">Avg Rate</th>
                  <th className="p-4 text-right">Total Amount</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {billingItems.map((item) => {
                  const itemPeriodKey = item.periodKey || item.weekStart;
                  const key = `${item.clientId}-${item.projectId}-${itemPeriodKey}`;
                  const rowPending = isPending && pendingKey === key;
                  const isExpanded = !!expandedRows[key];

                  // Group entry lines by employee to show clean member breakdown
                  const memberMap: Record<string, { employeeName: string; hours: number; rate: number; amount: number }> = {};
                  item.entries.forEach((e) => {
                    const empKey = `${e.employeeId}-${e.rate}`;
                    if (!memberMap[empKey]) {
                      memberMap[empKey] = {
                        employeeName: e.employeeName,
                        hours: 0,
                        rate: e.rate,
                        amount: 0,
                      };
                    }
                    memberMap[empKey].hours += e.hours;
                    memberMap[empKey].amount += e.amount;
                  });
                  const memberList = Object.values(memberMap);

                  return (
                    <React.Fragment key={key}>
                      <tr className="transition hover:bg-muted/40">
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleRow(key)}
                              className="cursor-pointer rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                              title={isExpanded ? "Hide member breakdown" : "Show member breakdown"}
                            >
                              {isExpanded ? (
                                <ChevronDown className="size-3.5" />
                              ) : (
                                <ChevronRight className="size-3.5" />
                              )}
                            </button>
                            <div>
                              <span className="block font-semibold text-foreground">
                                {item.clientName}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                {item.projectName}
                                {memberList.length > 1 && (
                                  <span className="ml-1.5 inline-block rounded-full bg-muted px-1.5 py-0.2 text-[9px] font-medium text-muted-foreground">
                                    {memberList.length} members
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 font-medium text-foreground tabular-nums">
                          {item.periodLabel ||
                            new Date(item.weekStart).toLocaleDateString("en-US", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                        </td>
                        <td className="p-4 text-right font-medium text-foreground tabular-nums">
                          {item.billableHours} hrs
                        </td>
                        <td className="p-4 text-right text-muted-foreground tabular-nums">
                          {symbol(item.currencyCode)}
                          {item.hourlyRate}/hr
                          {memberList.length > 1 && (
                            <span className="block text-[9px] text-muted-foreground">
                              (avg)
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {symbol(item.currencyCode)}
                          {item.totalAmount.toLocaleString()}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleGenerateInvoice(item)}
                            disabled={isPending}
                            className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                          >
                            {rowPending ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <FileText className="size-3.5" />
                            )}
                            Generate
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Member Details Row */}
                      {isExpanded && (
                        <tr className="bg-muted/20">
                          <td colSpan={6} className="px-8 py-3">
                            <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
                              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Member-wise Breakdown &amp; Rates
                              </p>
                              <div className="divide-y divide-border">
                                {memberList.map((m, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between py-1.5 text-xs"
                                  >
                                    <div className="flex items-center gap-2">
                                      <User className="size-3.5 text-muted-foreground" />
                                      <span className="font-medium text-foreground">
                                        {m.employeeName}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-6 tabular-nums">
                                      <span className="text-muted-foreground">
                                        {m.hours} hrs
                                      </span>
                                      <span className="font-mono text-muted-foreground">
                                        @ {symbol(item.currencyCode)}
                                        {m.rate}/hr
                                      </span>
                                      <span className="w-20 text-right font-semibold text-foreground">
                                        {symbol(item.currencyCode)}
                                        {m.amount.toLocaleString()}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
