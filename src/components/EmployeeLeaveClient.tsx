"use client";

import BookTimeOffForm from "./BookTimeOffForm";
import type { LeaveCalendar } from "@/lib/leave/rules";
import React, { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { cancelLeave } from "@/actions/employee";
import {
  CalendarDays,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CircleCheck,
  Ban,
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
  requestType: string;
  duration: string;
  reason: string | null;
  status: string;
  approvedBy: string | null;
  createdAt: string;
}

interface EmployeeLeaveClientProps {
  leaveTypes: LeaveTypeOption[];
  leaveHistory: LeaveHistoryItem[];
  employeeId: string;
  calendar: LeaveCalendar;
}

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
  calendar,
}: EmployeeLeaveClientProps) {
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const pendingCount = leaveHistory.filter((l) => l.status === "PENDING").length;
  const approvedCount = leaveHistory.filter(
    (l) => l.status === "APPROVED"
  ).length;
  const daysTaken = leaveHistory
    .filter((l) => l.status === "APPROVED" && l.requestType !== "WEEK_OFF")
    .reduce((sum, l) => sum + l.totalDays, 0);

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
              Book Time Off
            </button>
          )}
        </div>
      </section>

      {showForm && <BookTimeOffForm employeeId={employeeId} leaveTypes={leaveTypes} calendar={calendar} onClose={() => setShowForm(false)} onSuccess={() => { setShowForm(false); setSuccess("Time off submitted for approval."); }} />}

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
                      {leave.totalDays} day{leave.totalDays === 1 ? "" : "s"} · {leave.requestType === "WEEK_OFF" ? "Scheduled rest day" : leave.duration === "HALF_DAY" ? "Half Day" : "Full Day"}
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
