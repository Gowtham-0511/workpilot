"use client";

import React, { useState, useTransition } from "react";
import { generateInvoice } from "../actions/finance";
import {
  Receipt,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface BillingItem {
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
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
  const [isPending, startTransition] = useTransition();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const handleGenerateInvoice = async (item: BillingItem) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    setPendingKey(`${item.clientId}-${item.projectId}-${item.weekStart}`);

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
                b.weekStart === item.weekStart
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
        <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Pending Invoice Runs
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Calculated automatically from approved delivery-manager
              timesheets.
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {billingItems.length}{" "}
            {billingItems.length === 1 ? "Run" : "Runs"} available
          </span>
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
                  <th className="p-4">Billing Week</th>
                  <th className="p-4 text-right">Billable Hours</th>
                  <th className="p-4 text-right">Avg Rate</th>
                  <th className="p-4 text-right">Total Amount</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {billingItems.map((item) => {
                  const key = `${item.clientId}-${item.projectId}-${item.weekStart}`;
                  const rowPending = isPending && pendingKey === key;
                  return (
                    <tr key={key} className="transition hover:bg-muted/40">
                      <td className="p-4">
                        <span className="block font-semibold text-foreground">
                          {item.clientName}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {item.projectName}
                        </span>
                      </td>
                      <td className="p-4 font-medium text-foreground tabular-nums">
                        {new Date(item.weekStart).toLocaleDateString("en-US", {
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
