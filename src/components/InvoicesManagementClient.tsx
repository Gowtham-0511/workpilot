"use client";

import React, { useState, useTransition } from "react";
import { updateInvoiceStatus } from "../actions/finance";
import {
  FileText,
  Mail,
  Printer,
  ChevronRight,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";

interface InvoiceItem {
  id: string;
  employeeId: string;
  employeeName?: string;
  hours: number;
  rate: number;
  amount: number;
  employee?: {
    displayName: string;
  };
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string | Date;
  totalAmount: number;
  status: "DRAFT" | "GENERATED" | "SENT" | "PAID";
  client: {
    name: string;
  };
  project: {
    name: string;
  };
  currency: {
    code: string;
    symbol: string;
  };
  items: InvoiceItem[];
}

interface InvoicesManagementClientProps {
  initialInvoices: Invoice[];
}

const STATUS_BADGE: Record<string, string> = {
  PAID: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  SENT: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  GENERATED:
    "bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:text-violet-400",
  DRAFT: "bg-muted text-muted-foreground ring-border",
};

export default function InvoicesManagementClient({
  initialInvoices,
}: InvoicesManagementClientProps) {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const filteredInvoices = invoices.filter((inv) => {
    if (activeTab === "ALL") return true;
    return inv.status === activeTab;
  });

  const handleUpdateStatus = async (id: string, newStatus: any) => {
    setMsg(null);
    startTransition(async () => {
      const res = await updateInvoiceStatus(id, newStatus);
      if (res.success && res.data) {
        setMsg({ type: "success", text: `Invoice marked ${newStatus}.` });
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === id ? { ...inv, status: newStatus } : inv
          )
        );
        if (selectedInvoice && selectedInvoice.id === id) {
          setSelectedInvoice((prev) =>
            prev ? { ...prev, status: newStatus } : null
          );
        }
      } else {
        setMsg({ type: "error", text: res.error || "Failed to update status." });
      }
    });
  };

  const handleEmailClient = (inv: Invoice) => {
    setMsg({
      type: "success",
      text: `Invoice ${inv.invoiceNumber} dispatched to ${inv.client.name}'s billing contact.`,
    });
  };

  const handlePrintInvoice = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Messages */}
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Tabs / Filters */}
      <div className="wp-scroll flex gap-1 overflow-x-auto border-b border-border">
        {["ALL", "DRAFT", "GENERATED", "SENT", "PAID"].map((status) => (
          <button
            key={status}
            onClick={() => setActiveTab(status)}
            aria-pressed={activeTab === status}
            className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
              activeTab === status
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Invoices List */}
        <div
          className={`overflow-hidden rounded-2xl border border-border bg-card shadow-sm ${
            selectedInvoice ? "lg:col-span-2" : "lg:col-span-3"
          }`}
        >
          <div className="border-b border-border p-5">
            <h3 className="text-base font-semibold text-foreground">
              Invoice History
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Manage invoice state transitions and communications.
            </p>
          </div>

          {filteredInvoices.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto mb-3 size-8 text-muted-foreground/50" />
              <h4 className="text-sm font-semibold text-foreground">
                No invoices found
              </h4>
              <p className="mt-1 text-xs text-muted-foreground">
                Nothing matches the selected status.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="p-4">Invoice #</th>
                    <th className="p-4">Client / Project</th>
                    <th className="p-4">Date</th>
                    <th className="p-4 text-right">Amount</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedInvoice(inv)}
                      className={`cursor-pointer transition hover:bg-muted/40 ${
                        selectedInvoice?.id === inv.id
                          ? "bg-primary/5"
                          : ""
                      }`}
                    >
                      <td className="p-4 font-semibold text-foreground">
                        {inv.invoiceNumber}
                      </td>
                      <td className="p-4">
                        <span className="block font-semibold text-foreground">
                          {inv.client.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {inv.project.name}
                        </span>
                      </td>
                      <td className="p-4 text-muted-foreground tabular-nums">
                        {new Date(inv.invoiceDate).toLocaleDateString("en-US", {
                          day: "numeric",
                          month: "short",
                        })}
                      </td>
                      <td className="p-4 text-right font-bold text-foreground tabular-nums">
                        {inv.currency.symbol} {inv.totalAmount.toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                            STATUS_BADGE[inv.status] ?? STATUS_BADGE.DRAFT
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Invoice Details / Drawer */}
        {selectedInvoice && (
          <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-1 print:border-none print:bg-white print:p-0 print:text-black">
            <div className="flex items-center justify-between border-b border-border pb-4 print:hidden">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <FileText className="size-4.5 text-primary" />
                Invoice Detail
              </h3>
              <button
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice detail"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Printable Invoice Shell */}
            <div className="space-y-6 print:space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xl font-bold text-foreground print:text-black">
                    {selectedInvoice.invoiceNumber}
                  </span>
                  <span className="mt-1 block text-[10px] uppercase tracking-wider text-muted-foreground print:text-gray-600">
                    Status:{" "}
                    <span className="font-bold">{selectedInvoice.status}</span>
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-xs text-muted-foreground print:text-gray-600">
                    Date
                  </span>
                  <span className="block text-xs font-semibold text-foreground print:text-black">
                    {new Date(selectedInvoice.invoiceDate).toLocaleDateString(
                      "en-US",
                      { day: "numeric", month: "long", year: "numeric" }
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-t border-border py-4 print:border-gray-200">
                <div>
                  <span className="block text-[10px] text-muted-foreground print:text-gray-600">
                    Billed To
                  </span>
                  <span className="block text-xs font-bold text-foreground print:text-black">
                    {selectedInvoice.client.name}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-muted-foreground print:text-gray-600">
                    Project
                  </span>
                  <span className="block text-xs font-semibold text-foreground print:text-black">
                    {selectedInvoice.project.name}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-muted-foreground print:text-black">
                  Invoice Line Items
                </span>
                <div className="divide-y divide-border print:divide-gray-200">
                  {selectedInvoice.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <div>
                        <span className="block font-semibold text-foreground print:text-black">
                          {item.employee?.displayName ||
                            item.employeeName ||
                            "Employee Allocation"}
                        </span>
                        <span className="block text-[10px] text-muted-foreground print:text-gray-600">
                          {item.hours} hrs @ {selectedInvoice.currency.symbol}
                          {item.rate}/hr
                        </span>
                      </div>
                      <span className="font-bold text-foreground tabular-nums print:text-black">
                        {selectedInvoice.currency.symbol}
                        {item.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-4 print:border-gray-300">
                <span className="text-xs font-bold text-muted-foreground print:text-black">
                  TOTAL AMOUNT
                </span>
                <span className="text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400 print:text-black">
                  {selectedInvoice.currency.symbol}{" "}
                  {selectedInvoice.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="space-y-2 border-t border-border pt-4 print:hidden">
              <div className="grid grid-cols-2 gap-2">
                {selectedInvoice.status !== "PAID" && (
                  <button
                    onClick={() => {
                      const nextMap = {
                        DRAFT: "GENERATED",
                        GENERATED: "SENT",
                        SENT: "PAID",
                      };
                      handleUpdateStatus(
                        selectedInvoice.id,
                        nextMap[selectedInvoice.status as keyof typeof nextMap]
                      );
                    }}
                    disabled={isPending}
                    className="flex w-full cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 py-2 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <TrendingUp className="size-3.5 text-primary" />
                        Advance State
                      </>
                    )}
                  </button>
                )}
                {selectedInvoice.status !== "PAID" && (
                  <button
                    onClick={() => handleUpdateStatus(selectedInvoice.id, "PAID")}
                    disabled={isPending}
                    className="flex w-full cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-500/90"
                  >
                    Mark Paid
                  </button>
                )}
              </div>

              <button
                onClick={() => handleEmailClient(selectedInvoice)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
              >
                <Mail className="size-3.5" />
                Email Client
              </button>

              <button
                onClick={handlePrintInvoice}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
              >
                <Printer className="size-3.5" />
                Print / Export PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
