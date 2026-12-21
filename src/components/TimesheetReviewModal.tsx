"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Clock,
  CalendarDays,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Calendar,
  UserCheck,
  Building,
  Briefcase,
  ChevronRight,
  Sparkles,
  Info,
  Maximize2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getTimesheetReviewData } from "@/actions/approvals";

interface TimesheetReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  timesheetHeaderId: string;
  employeeName: string;
  employeeId: string;
  weekStart: string;
  managedProjectIds?: string[];
  managedProjectNames?: string[];
  onApprove: (comment: string) => Promise<void>;
  onReject: (comment: string) => Promise<void>;
  actionLoading: boolean;
}

export default function TimesheetReviewModal({
  isOpen,
  onClose,
  timesheetHeaderId,
  employeeName,
  employeeId,
  weekStart,
  managedProjectIds,
  managedProjectNames,
  onApprove,
  onReject,
  actionLoading,
}: TimesheetReviewModalProps) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !actionLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, actionLoading, onClose]);

  useEffect(() => {
    if (!isOpen || !employeeId || !weekStart) return;

    let isMounted = true;
    setLoading(true);
    setError(null);

    getTimesheetReviewData(employeeId, weekStart).then((res) => {
      if (!isMounted) return;
      if (res.success && "data" in res && res.data) {
        setData(res.data);
      } else {
        setError(res.error || "Failed to load timesheet details.");
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen, employeeId, weekStart]);

  if (!isOpen || !mounted) return null;

  const formatDate = (dateStr: string, format: "short" | "day" | "full" = "short") => {
    const date = new Date(dateStr);
    if (format === "day")
      return date.toLocaleDateString("en-US", { weekday: "short" });
    if (format === "full")
      return date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handleApproveClick = async () => {
    setCommentError(null);
    await onApprove(comment);
  };

  const handleRejectClick = async () => {
    if (!comment.trim()) {
      setCommentError("A comment is required when rejecting a timesheet.");
      return;
    }
    setCommentError(null);
    await onReject(comment);
  };

  // Build grid matrix rows from loaded data (scoped to managedProjectIds if supplied)
  let gridRows: Array<{
    projectId: string;
    projectName: string;
    projectCode: string;
    activityName: string;
    workLocation: string;
    shift: string;
    billingType: string;
    dayHours: number[];
    dayNotes: string[];
    rowTotal: number;
  }> = [];

  let dayTotals: number[] = [0, 0, 0, 0, 0, 0, 0];
  let grandTotal = 0;

  if (data?.days) {
    const rowMap = new Map<string, any>();

    data.days.forEach((day: any, dIdx: number) => {
      day.entries?.forEach((entry: any) => {
        // If managedProjectIds is specified and non-empty, only include entries for those projects
        if (
          managedProjectIds &&
          managedProjectIds.length > 0 &&
          entry.projectId &&
          !managedProjectIds.includes(entry.projectId)
        ) {
          return;
        }

        const key = `${entry.projectId || "bench"}_${entry.projectActivityId || "act"}_${entry.workLocation || "loc"}_${entry.shift || "sh"}_${entry.billingType || "bill"}`;
        
        if (!rowMap.has(key)) {
          rowMap.set(key, {
            projectId: entry.projectId,
            projectName: entry.projectName || "Bench Activity",
            projectCode: entry.projectCode || "BENCH",
            activityName: entry.projectActivityName || "General Task",
            workLocation: entry.workLocation || "OFFSHORE",
            shift: entry.shift || "DAY",
            billingType: entry.billingType === "BILLABLE" ? "Billable" : "Non-Bill",
            dayHours: [0, 0, 0, 0, 0, 0, 0],
            dayNotes: ["", "", "", "", "", "", ""],
            rowTotal: 0,
          });
        }

        const row = rowMap.get(key);
        row.dayHours[dIdx] += Number(entry.hours) || 0;
        if (entry.description) {
          row.dayNotes[dIdx] = entry.description;
        }
        row.rowTotal += Number(entry.hours) || 0;
        dayTotals[dIdx] += Number(entry.hours) || 0;
        grandTotal += Number(entry.hours) || 0;
      });
    });

    gridRows = Array.from(rowMap.values());
  }

  const expectedHours = data?.header?.expectedHours ?? 40;
  const targetPct = expectedHours > 0 ? Math.min(100, Math.round((grandTotal / expectedHours) * 100)) : 0;
  const weekendDays = data?.weekendDays || ["saturday", "sunday"];
  const workingHoursPerDay = data?.workingHoursPerDay || 8;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !actionLoading) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-6 lg:p-8 overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="relative flex flex-col w-full max-w-7xl max-h-[90vh] rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-muted/30 px-6 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/20">
              <Clock className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-clock text-[0.62rem] font-bold uppercase tracking-[0.16em] text-primary">
                  Weekly Timesheet Review
                </span>
                <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-clock text-[0.58rem] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                  {data?.header?.status || "SUBMITTED"}
                </span>
              </div>
              <h2 className="mt-0.5 truncate font-display text-xl font-bold tracking-tight text-foreground">
                {employeeName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {data?.header && (
              <div className="flex items-center gap-4 rounded-xl border border-border bg-background px-4 py-1.5 shadow-2xs">
                <div>
                  <span className="block font-clock text-[0.52rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Target
                  </span>
                  <span className="font-clock text-xs font-bold text-foreground tabular-nums">
                    {expectedHours} hrs
                  </span>
                </div>
                <span className="h-6 w-px bg-border" />
                <div>
                  <span className="block font-clock text-[0.52rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Logged
                  </span>
                  <span className={cn("font-clock text-xs font-bold tabular-nums", grandTotal >= expectedHours ? "text-success" : "text-primary")}>
                    {grandTotal} hrs ({targetPct}%)
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={onClose}
              disabled={actionLoading}
              aria-label="Close dialog"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/40 hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 wp-scroll">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="font-clock text-xs uppercase tracking-wider text-muted-foreground">
                Loading employee timesheet data...
              </p>
            </div>
          ) : error ? (
            <div className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-xs text-destructive">
              <AlertCircle className="size-5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : data ? (
            <>
              {/* Employee & Week Info Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                  <span className="block font-clock text-[0.55rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Week Period
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 font-display text-sm font-semibold text-foreground">
                    <CalendarDays className="size-4 text-primary" />
                    {formatDate(data.header.weekStart, "full")} – {formatDate(data.header.weekEnd, "full")}
                  </span>
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                  <span className="block font-clock text-[0.55rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Designated Approvers
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {data.designatedApprovers?.length > 0 ? (
                      data.designatedApprovers.map((appr: any, idx: number) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-full bg-background border border-border px-2 py-0.5 text-xs font-medium text-foreground"
                        >
                          <UserCheck className="size-3 text-primary" />
                          {appr.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">Direct Reporting Delivery Manager</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                  <span className="block font-clock text-[0.55rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Submission Time
                  </span>
                  <span className="mt-1 block text-xs font-medium text-foreground">
                    {data.header.submittedAt ? new Date(data.header.submittedAt).toLocaleString() : "Recently submitted"}
                  </span>
                </div>
              </div>

              {/* Approver Project Scope Notice if filtered */}
              {managedProjectNames && managedProjectNames.length > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs text-primary">
                  <Briefcase className="size-4 shrink-0" />
                  <span>
                    Viewing timesheet scope for your assigned project(s): <strong className="font-semibold text-foreground">{managedProjectNames.join(", ")}</strong>. Total logged under your review: <strong className="font-semibold text-foreground">{grandTotal.toFixed(1)} hrs</strong>.
                  </span>
                </div>
              )}

              {/* Weekly Timesheet Matrix Table (Exact Match to My Timesheets) */}
              <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-primary" />
                    <h3 className="font-display text-sm font-bold text-foreground">
                      Weekly Timesheet Matrix
                    </h3>
                  </div>
                  <span className="font-clock text-[0.58rem] uppercase tracking-wider text-muted-foreground">
                    7 Days Breakdown (Mon – Sun)
                  </span>
                </div>

                <div className="overflow-x-auto wp-scroll pb-1">
                  <table className="w-full text-left border-collapse min-w-[950px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/30 font-clock text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-3 w-[160px]">Project</th>
                        <th className="py-2.5 px-3 w-[140px]">Activity</th>
                        <th className="py-2.5 px-2 w-[80px]">Location</th>
                        <th className="py-2.5 px-2 w-[70px]">Shift</th>
                        <th className="py-2.5 px-2 w-[75px]">Billing</th>

                        {/* 7 Days Headers */}
                        {data.days.map((day: any) => {
                          const dayShort = formatDate(day.workDate, "day");
                          const dateNum = new Date(day.workDate).getDate();
                          const dayName = new Date(day.workDate)
                            .toLocaleDateString("en-US", { weekday: "long" })
                            .toLowerCase();
                          const isWeekend = weekendDays.includes(dayName);

                          return (
                            <th
                              key={day.id}
                              className={cn(
                                "py-2.5 px-2 text-center w-[95px] border-l border-border/40",
                                isWeekend ? "bg-muted/60" : ""
                              )}
                            >
                              <div className="flex flex-col items-center">
                                <span>{dayShort}</span>
                                <span className="text-[0.6rem] font-normal opacity-75">{dateNum}</span>
                                {day.isHoliday && (
                                  <span className="mt-0.5 rounded px-1 text-[0.5rem] bg-warning/20 text-warning truncate max-w-[75px]">
                                    Holiday
                                  </span>
                                )}
                                {day.isLeave && (
                                  <span className="mt-0.5 rounded px-1 text-[0.5rem] bg-primary/20 text-primary truncate max-w-[75px]">
                                    Leave
                                  </span>
                                )}
                              </div>
                            </th>
                          );
                        })}

                        <th className="py-2.5 px-3 text-center w-[75px] border-l border-border/60">
                          Total
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-border">
                      {gridRows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-muted/15 transition-colors">
                          <td className="py-2.5 px-3">
                            <span className="block font-medium text-xs text-foreground">
                              {row.projectName}
                            </span>
                            <span className="font-clock text-[0.62rem] text-muted-foreground">
                              {row.projectCode}
                            </span>
                          </td>

                          <td className="py-2.5 px-3">
                            <span className="text-xs text-foreground">{row.activityName}</span>
                          </td>

                          <td className="py-2.5 px-2">
                            <span className="inline-flex rounded-md border border-border bg-background px-1.5 py-0.5 text-[0.68rem] text-foreground font-medium">
                              {row.workLocation}
                            </span>
                          </td>

                          <td className="py-2.5 px-2">
                            <span className="inline-flex rounded-md border border-border bg-background px-1.5 py-0.5 text-[0.68rem] text-foreground font-medium">
                              {row.shift}
                            </span>
                          </td>

                          <td className="py-2.5 px-2">
                            <span className="inline-flex rounded-md border border-border bg-background px-1.5 py-0.5 text-[0.68rem] text-foreground font-medium">
                              {row.billingType}
                            </span>
                          </td>

                          {/* 7 Daily Columns */}
                          {row.dayHours.map((hours, dIdx) => {
                            const day = data.days[dIdx];
                            const note = row.dayNotes[dIdx];
                            const dayName = new Date(day.workDate)
                              .toLocaleDateString("en-US", { weekday: "long" })
                              .toLowerCase();
                            const isWeekend = weekendDays.includes(dayName);

                            return (
                              <td
                                key={dIdx}
                                className={cn(
                                  "py-2.5 px-1.5 text-center border-l border-border/40 align-top",
                                  isWeekend ? "bg-muted/30" : "",
                                  day.isHoliday ? "bg-warning/[0.04]" : ""
                                )}
                              >
                                <div className="flex flex-col items-center gap-1">
                                  <span
                                    className={cn(
                                      "inline-block rounded-md px-2 py-0.5 font-clock text-xs font-bold tabular-nums",
                                      hours > 0
                                        ? "bg-primary/10 text-primary border border-primary/20"
                                        : "text-muted-foreground/40"
                                    )}
                                  >
                                    {hours > 0 ? `${hours}h` : "—"}
                                  </span>
                                  {note && (
                                    <span
                                      title={note}
                                      className="line-clamp-2 max-w-[85px] whitespace-pre-line text-[0.62rem] text-muted-foreground leading-tight px-0.5"
                                    >
                                      {note}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}

                          {/* Row Total */}
                          <td className="py-2.5 px-3 text-center border-l border-border/60 align-middle">
                            <span className="font-clock text-xs font-bold tabular-nums text-foreground">
                              {row.rowTotal.toFixed(1)}h
                            </span>
                          </td>
                        </tr>
                      ))}

                      {gridRows.length === 0 && (
                        <tr>
                          <td colSpan={13} className="py-8 text-center text-xs text-muted-foreground">
                            No project entries found for this weekly timesheet.
                          </td>
                        </tr>
                      )}
                    </tbody>

                    {/* Daily Column Totals */}
                    <tfoot>
                      <tr className="border-t-2 border-border bg-muted/40 font-clock font-bold">
                        <td
                          colSpan={5}
                          className="py-3 px-4 text-xs font-display uppercase tracking-wider text-foreground"
                        >
                          Daily Totals
                        </td>

                        {dayTotals.map((logged, dIdx) => {
                          const day = data.days[dIdx];
                          const dayName = new Date(day.workDate)
                            .toLocaleDateString("en-US", { weekday: "long" })
                            .toLowerCase();
                          const isWeekend = weekendDays.includes(dayName);

                          return (
                            <td
                              key={dIdx}
                              className={cn(
                                "py-3 px-2 text-center border-l border-border/40",
                                isWeekend ? "bg-muted/50" : ""
                              )}
                            >
                              <span
                                className={cn(
                                  "text-xs tabular-nums font-bold",
                                  logged >= workingHoursPerDay
                                    ? "text-success"
                                    : logged > 0
                                    ? "text-primary"
                                    : "text-muted-foreground/40"
                                )}
                              >
                                {logged.toFixed(1)}h
                              </span>
                            </td>
                          );
                        })}

                        <td className="py-3 px-3 text-center border-l border-border/60 font-clock text-xs font-extrabold text-primary tabular-nums">
                          {grandTotal.toFixed(1)}h
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Task Notes & Descriptions Feed */}
              <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                <h4 className="font-display text-xs font-bold uppercase tracking-wider text-foreground mb-3 flex items-center gap-1.5">
                  <Info className="size-3.5 text-primary" />
                  Detailed Work Breakdown & Daily Notes
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.days?.flatMap((d: any) =>
                    d.entries?.filter((e: any) => {
                      if (
                        managedProjectIds &&
                        managedProjectIds.length > 0 &&
                        e.projectId &&
                        !managedProjectIds.includes(e.projectId)
                      ) {
                        return false;
                      }
                      return true;
                    }).map((e: any) => ({
                      date: d.workDate,
                      project: e.projectName,
                      activity: e.projectActivityName,
                      hours: e.hours,
                      note: e.description,
                      id: e.id,
                    }))
                  ).filter((item: any) => item.hours > 0).map((item: any, idx: number) => (
                    <div
                      key={item.id || idx}
                      className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/20 p-3 text-xs"
                    >
                      <span className="font-clock text-[0.62rem] font-bold text-primary bg-primary/10 rounded px-1.5 py-0.5 shrink-0 mt-0.5">
                        {formatDate(item.date, "full")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-foreground truncate">{item.project}</span>
                          <span className="font-clock font-bold tabular-nums text-foreground shrink-0">{item.hours}h</span>
                        </div>
                        <p className="text-muted-foreground mt-0.5 text-[0.72rem] leading-relaxed">
                          <span className="text-foreground/75 font-medium">{item.activity}:</span> {item.note || "No specific note provided"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Modal Footer / Approval Action Strip */}
        <div className="border-t border-border bg-muted/30 p-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 max-w-xl">
              <input
                type="text"
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  if (commentError) setCommentError(null);
                }}
                placeholder="Add an approval note (optional) or rejection reason (required)..."
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
              {commentError && (
                <p className="mt-1 text-[0.68rem] text-destructive font-medium">
                  {commentError}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={actionLoading}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent transition"
              >
                Close
              </button>

              <button
                type="button"
                onClick={handleRejectClick}
                disabled={actionLoading || loading || !data}
                className="inline-flex items-center gap-1.5 rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90 transition shadow-xs disabled:opacity-50"
              >
                {actionLoading ? <Loader2 className="size-3.5 animate-spin" /> : <XCircle className="size-3.5" />}
                Reject Timesheet
              </button>

              <button
                type="button"
                onClick={handleApproveClick}
                disabled={actionLoading || loading || !data}
                className="inline-flex items-center gap-1.5 rounded-xl bg-success px-5 py-2 text-xs font-semibold text-white hover:bg-success/90 transition shadow-xs disabled:opacity-50"
              >
                {actionLoading ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                Approve Timesheet
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
