"use client";

import React, { useState, useTransition } from "react";
import { approveRejectExpense } from "../actions/finance";
import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  Eye,
  AlertCircle,
  Loader2,
  DollarSign,
} from "lucide-react";

interface Expense {
  id: string;
  employeeId: string;
  projectId: string | null;
  expenseDate: string | Date;
  expenseType: string;
  amount: number;
  currencyId: string;
  description: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  employee: {
    displayName: string;
  };
  project?: {
    name: string;
  } | null;
  currency: {
    code: string;
    symbol: string;
  };
}

interface ExpenseManagementClientProps {
  initialExpenses: Expense[];
}

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PENDING: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
};

export default function ExpenseManagementClient({
  initialExpenses,
}: ExpenseManagementClientProps) {
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [selectedReceipt, setSelectedReceipt] = useState<Expense | null>(null);
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const pendingCount = expenses.filter((e) => e.status === "PENDING").length;
  const approvedCount = expenses.filter((e) => e.status === "APPROVED").length;
  const rejectedCount = expenses.filter((e) => e.status === "REJECTED").length;

  const totalAmountINR = expenses
    .filter((e) => e.status === "APPROVED")
    .reduce((sum, e) => {
      const val = e.currency.code === "USD" ? e.amount * 85 : e.amount;
      return sum + val;
    }, 0);

  const handleAction = async (
    id: string,
    newStatus: "APPROVED" | "REJECTED"
  ) => {
    setMsg(null);
    setPendingId(id);
    startTransition(async () => {
      const res = await approveRejectExpense(id, newStatus);
      if (res.success) {
        setMsg({
          type: "success",
          text: `Expense claim ${newStatus.toLowerCase()}.`,
        });
        setExpenses((prev) =>
          prev.map((e) => (e.id === id ? { ...e, status: newStatus } : e))
        );
      } else {
        setMsg({
          type: "error",
          text: res.error || "Failed to update expense status.",
        });
      }
      setPendingId(null);
    });
  };

  const stats = [
    { label: "Pending Approval", value: pendingCount, tone: "text-foreground" },
    {
      label: "Approved Claims",
      value: approvedCount,
      tone: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Rejected Claims",
      value: rejectedCount,
      tone: "text-rose-600 dark:text-rose-400",
    },
  ];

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

      {/* Expense Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {s.label}
            </span>
            <span className={`mt-2 block text-2xl font-bold tabular-nums ${s.tone}`}>
              {s.value}
            </span>
          </div>
        ))}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Disbursed
          </span>
          <span className="mt-2 block text-2xl font-bold text-foreground tabular-nums">
            ₹{" "}
            {totalAmountINR.toLocaleString(undefined, {
              maximumFractionDigits: 0,
            })}
          </span>
        </div>
      </div>

      {/* Expense table list */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border p-5">
          <h3 className="text-base font-semibold text-foreground">
            Expense Reimbursements
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Audit employee expense items, receipts, and allocations.
          </p>
        </div>

        {expenses.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <h4 className="text-sm font-semibold text-foreground">
              No expense submissions
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              There are no expense claims currently filed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Expense Details</th>
                  <th className="p-4">Project</th>
                  <th className="p-4 text-right">Amount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Receipt</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {exp.employee.displayName}
                    </td>
                    <td className="p-4">
                      <span className="block font-semibold text-foreground">
                        {exp.expenseType}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {exp.description || "N/A"}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {exp.project?.name || "Overhead / Internal"}
                    </td>
                    <td className="p-4 text-right font-bold text-foreground tabular-nums">
                      {exp.currency.symbol} {exp.amount.toLocaleString()}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[exp.status] ?? STATUS_BADGE.PENDING
                        }`}
                      >
                        {exp.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => setSelectedReceipt(exp)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-primary/20 bg-primary/5 px-2 py-1 text-[10px] font-semibold text-primary transition hover:bg-primary/10"
                      >
                        <Eye className="size-3" />
                        View
                      </button>
                    </td>
                    <td className="p-4 text-right">
                      {exp.status === "PENDING" && (
                        <div className="inline-flex gap-2">
                          <button
                            onClick={() => handleAction(exp.id, "APPROVED")}
                            disabled={isPending}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500 dark:hover:bg-emerald-500/90"
                          >
                            {isPending && pendingId === exp.id && (
                              <Loader2 className="size-3 animate-spin" />
                            )}
                            Approve
                          </button>
                          <button
                            onClick={() => handleAction(exp.id, "REJECTED")}
                            disabled={isPending}
                            className="cursor-pointer rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Receipt attachment"
            onClick={(e) => e.stopPropagation()}
            className="wp-rise w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="text-sm font-bold text-foreground">
                Receipt Attachment
              </h4>
              <button
                onClick={() => setSelectedReceipt(null)}
                aria-label="Close receipt"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <XCircle className="size-5" />
              </button>
            </div>
            {/* Visual receipt mock */}
            <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-4">
              <DollarSign className="mb-2 size-8 text-primary/30" />
              <span className="text-xs font-bold text-foreground">
                {selectedReceipt.expenseType} Receipt
              </span>
              <span className="mt-1 text-[10px] text-muted-foreground">
                Transaction Ref: RC-
                {selectedReceipt.id.slice(-8).toUpperCase()}
              </span>
              <span className="mt-3 text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {selectedReceipt.currency.symbol}{" "}
                {selectedReceipt.amount.toLocaleString()}
              </span>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
              <span className="mb-1 block font-semibold text-foreground">
                Details
              </span>
              Filed by{" "}
              <span className="font-medium text-foreground">
                {selectedReceipt.employee.displayName}
              </span>{" "}
              on {new Date(selectedReceipt.expenseDate).toLocaleDateString()}.
              Description: {selectedReceipt.description || "No memo provided."}
            </div>
            <button
              onClick={() => setSelectedReceipt(null)}
              className="w-full cursor-pointer rounded-lg border border-border bg-muted/40 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
