"use client";

import React, { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { applyLeave, cancelLeave } from "@/actions/employee";
import {
  CalendarDays,
  Plus,
  X,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CircleCheck,
  Ban,
  CalendarClock,
} from "lucide-react";

interface LeaveTypeOption {
  id: string;
  code: string;
  name: string;
  isPaid: boolean;
}

interface LeaveHistoryItem {
  id: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string | null;
  status: string;
  approvedBy: string | null;
  createdAt: string;
}

interface EmployeeLeaveClientProps {
  leaveTypes: LeaveTypeOption[];
  leaveHistory: LeaveHistoryItem[];
  employeeId: string;
}

const fieldCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
const labelCls =
  "mb-1 block font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground";

function statusMeta(status: string) {
  switch (status) {
    case "PENDING":
      return {
        cls: "bg-warning/15 text-warning",
        accent: "border-l-warning",
        icon: Clock,
      };
    case "APPROVED":
      return {
        cls: "bg-success/12 text-success",
        accent: "border-l-success",
        icon: CheckCircle2,
      };
    case "REJECTED":
      return {
        cls: "bg-destructive/12 text-destructive",
        accent: "border-l-destructive",
        icon: XCircle,
      };
    case "CANCELLED":
      return {
        cls: "bg-muted text-muted-foreground",
        accent: "border-l-muted-foreground/40",
        icon: Ban,
      };
    default:
      return {
        cls: "bg-muted text-muted-foreground",
        accent: "border-l-border",
        icon: Clock,
      };
  }
}

function StatTile({
  label,
  value,
  accent,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  accent?: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="size-3" />
        {label}
      </p>
      <p
        className={cn(
          "mt-2 font-clock text-2xl font-semibold tabular-nums",
          accent ?? "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}

export default function EmployeeLeaveClient({
  leaveTypes,
  leaveHistory,
  employeeId,
}: EmployeeLeaveClientProps) {
  const [showForm, setShowForm] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState(leaveTypes[0]?.id || "");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const calculateDays = (from: string, to: string): number => {
    if (!from || !to) return 0;
    const start = new Date(from);
    const end = new Date(to);
    if (end < start) return 0;
    let count = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
      const day = cursor.getDay();
      if (day !== 0 && day !== 6) count++;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  };

  const totalDays = calculateDays(fromDate, toDate);

  const pendingCount = leaveHistory.filter((l) => l.status === "PENDING").length;
  const approvedCount = leaveHistory.filter(
    (l) => l.status === "APPROVED"
  ).length;
  const daysTaken = leaveHistory
    .filter((l) => l.status === "APPROVED")
    .reduce((sum, l) => sum + l.totalDays, 0);

  const resetForm = () => {
    setShowForm(false);
    setError(null);
    setFromDate("");
    setToDate("");
    setReason("");
  };

  const handleSubmit = () => {
    setError(null);
    setSuccess(null);

    if (!leaveTypeId || !fromDate || !toDate) {
      setError("Please fill all required fields.");
      return;
    }
    if (totalDays <= 0) {
      setError("The end date must be on or after the start date.");
      return;
    }

    startTransition(async () => {
      const result = await applyLeave({
        employeeId,
        leaveTypeId,
        fromDate,
        toDate,
        totalDays,
        reason: reason || undefined,
      });

      if (result.success) {
        setSuccess("Leave request submitted.");
        resetForm();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(result.error || "Failed to apply for leave.");
      }
    });
  };

  const handleCancel = (leaveId: string) => {
    if (!window.confirm("Cancel this leave request? This can't be undone."))
      return;
    setError(null);
    startTransition(async () => {
      const result = await cancelLeave(leaveId);
      if (!result.success) {
        setError(result.error || "Failed to cancel leave.");
      }
    });
  };

  const fmt = (d: string, withYear = false) =>
    new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(withYear ? { year: "numeric" } : {}),
    });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {(success || error) && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-200",
            success
              ? "border-success/30 bg-success/8 text-success"
              : "border-destructive/30 bg-destructive/8 text-destructive"
          )}
        >
          {success ? (
            <CircleCheck className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          {success || error}
        </div>
      )}

      {/* Summary + request action */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 100% 0%, color-mix(in oklch, var(--primary), transparent 90%), transparent 60%)",
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid flex-1 grid-cols-3 gap-3">
            <StatTile
              label="Pending"
              value={pendingCount}
              accent={pendingCount > 0 ? "text-warning" : undefined}
              icon={Clock}
            />
            <StatTile
              label="Approved"
              value={approvedCount}
              accent="text-success"
              icon={CheckCircle2}
            />
            <StatTile label="Days taken" value={daysTaken} icon={CalendarDays} />
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30"
            >
              <Plus className="size-4" />
              Request leave
            </button>
          )}
        </div>
      </section>

      {/* Request form */}
      {showForm && (
        <section className="rounded-3xl border border-border bg-card p-6 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              <CalendarClock className="size-4 text-primary" />
              New Request
            </h3>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close form"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={labelCls}>
                Leave type <span className="text-destructive">*</span>
              </span>
              <select
                value={leaveTypeId}
                onChange={(e) => setLeaveTypeId(e.target.value)}
                className={fieldCls}
              >
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.name} {lt.isPaid ? "(Paid)" : "(Unpaid)"}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className={labelCls}>
                From <span className="text-destructive">*</span>
              </span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className={cn(fieldCls, "dark:[color-scheme:dark]")}
              />
            </label>
            <label>
              <span className={labelCls}>
                To <span className="text-destructive">*</span>
              </span>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
                className={cn(fieldCls, "dark:[color-scheme:dark]")}
              />
            </label>

            {totalDays > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm text-primary sm:col-span-2">
                <CalendarDays className="size-4 shrink-0" />
                <span className="font-clock tabular-nums">
                  {totalDays} working day{totalDays > 1 ? "s" : ""}
                </span>
                <span className="text-primary/70">
                  · {fmt(fromDate)} – {fmt(toDate, true)}
                </span>
              </div>
            )}

            <label className="sm:col-span-2">
              <span className={labelCls}>Reason</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="Optional — a short note for your approver."
                className={cn(
                  fieldCls,
                  "resize-none placeholder:text-muted-foreground/50"
                )}
              />
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending || totalDays <= 0}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              <Send className="size-3.5" />
              {isPending ? "Submitting…" : "Submit request"}
            </button>
          </div>
        </section>
      )}

      {/* History */}
      <section
        className="wp-rise rounded-3xl border border-border bg-card p-6"
        style={{ animationDelay: "160ms" }}
      >
        <h3 className="mb-4 flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          <CalendarDays className="size-4 text-primary" />
          Leave History
        </h3>

        {leaveHistory.length === 0 ? (
          <div className="flex flex-col items-center py-9 text-center">
            <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <CalendarDays className="size-6" />
            </span>
            <p className="text-sm font-medium text-foreground">
              No leave requests yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your requests will appear here once you submit one.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {leaveHistory.map((leave) => {
              const meta = statusMeta(leave.status);
              const Icon = meta.icon;
              return (
                <li
                  key={leave.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border border-l-2 border-border bg-card/40 p-4 transition-colors hover:bg-accent/30 sm:flex-row sm:items-center sm:justify-between",
                    meta.accent
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {leave.leaveType}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-clock text-[0.54rem] font-bold uppercase tracking-[0.1em]",
                          meta.cls
                        )}
                      >
                        <Icon className="size-3" />
                        {leave.status}
                      </span>
                    </div>
                    <p className="mt-1 font-clock text-xs tabular-nums text-muted-foreground">
                      {fmt(leave.fromDate)} – {fmt(leave.toDate, true)}
                      <span className="px-1.5 text-muted-foreground/40">·</span>
                      {leave.totalDays} day{leave.totalDays > 1 ? "s" : ""}
                    </p>
                    {leave.reason && (
                      <p className="mt-1 text-xs text-muted-foreground/80">
                        {leave.reason}
                      </p>
                    )}
                  </div>
                  {leave.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => handleCancel(leave.id)}
                      disabled={isPending}
                      className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    >
                      Cancel request
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
