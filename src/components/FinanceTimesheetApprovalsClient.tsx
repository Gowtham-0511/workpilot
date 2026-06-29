"use client";

import React, { useState, useTransition } from "react";
import {
  submitFinanceTimesheetDecision,
  type FinanceTimesheetRow,
} from "../actions/finance-approvals";
import { Clock, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  PARTIALLY_APPROVED:
    "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  SUBMITTED:
    "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  DRAFT: "bg-muted text-muted-foreground ring-border",
  RETURNED:
    "bg-orange-500/10 text-orange-600 ring-orange-500/20 dark:text-orange-400",
  OVERDUE: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
};

interface Props {
  initialRows: FinanceTimesheetRow[];
}

export default function FinanceTimesheetApprovalsClient({ initialRows }: Props) {
  const [rows, setRows] = useState<FinanceTimesheetRow[]>(initialRows);
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const apply = (
    id: string,
    action: "APPROVE" | "REJECT",
    comments?: string
  ) => {
    setMsg(null);
    setPendingId(id);
    startTransition(async () => {
      const res = await submitFinanceTimesheetDecision(id, { action, comments });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: res.data.status } : r))
        );
        setMsg({ type: "success", text: `Timesheet ${action.toLowerCase()}d.` });
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
    });
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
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

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <h4 className="text-sm font-semibold text-foreground">
              No timesheets found
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              No timesheets match the current view.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Week</th>
                  <th className="p-4 text-right">Hours</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-semibold text-foreground">
                      {r.employeeName}
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(r.weekStart).toLocaleDateString()} –{" "}
                      {new Date(r.weekEnd).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-foreground">
                      {r.totalHours.toFixed(2)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[r.status] ?? STATUS_BADGE.DRAFT
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          onClick={() => apply(r.id, "APPROVE")}
                          disabled={isPending}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500"
                        >
                          {isPending && pendingId === r.id && (
                            <Loader2 className="size-3 animate-spin" />
                          )}
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setRejectId(r.id);
                            setReason("");
                          }}
                          disabled={isPending}
                          className="cursor-pointer rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reject timesheet"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <h4 className="text-sm font-bold text-foreground">
              Reject timesheet
            </h4>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for rejection (required)"
              className="h-24 w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectId(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                disabled={reason.trim().length === 0}
                onClick={() => {
                  const id = rejectId;
                  setRejectId(null);
                  if (id) apply(id, "REJECT", reason.trim());
                }}
                className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                Confirm reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
