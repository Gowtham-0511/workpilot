"use client";

import React, { useState, useTransition, useMemo, useEffect } from "react";
import {
  submitFinanceLeaveDecision,
  submitFinanceBulkLeaveDecision,
  getFinanceLeaves,
  type FinanceLeaveRow,
  type FinanceLeaveStats,
} from "../actions/finance-approvals";
import { getWeekRange } from "../lib/finance/financeApprovalHelpers";
import {
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Search,
  X,
  CheckCheck,
  XCircle,
  Eye,
  RotateCcw,
  Sparkles,
  Building2,
  Palmtree,
  CalendarRange,
} from "lucide-react";
import { Badge } from "./ui/badge";

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400 dark:bg-emerald-500/15",
  REJECTED:
    "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400 dark:bg-rose-500/15",
  PENDING:
    "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400 dark:bg-amber-500/15",
  CANCELLED: "bg-muted text-muted-foreground ring-border",
};

type PresetType =
  | "CURRENT_WEEK"
  | "LAST_WEEK"
  | "THIS_MONTH"
  | "NEXT_30_DAYS"
  | "ALL_TIME"
  | "CUSTOM";

interface Props {
  initialRows: FinanceLeaveRow[];
  initialStats: FinanceLeaveStats;
  initialFilters: {
    fromDate: string;
    toDate: string;
    status: string;
    search: string;
  };
}

export default function FinanceLeaveApprovalsClient({
  initialRows,
  initialStats,
  initialFilters,
}: Props) {
  const currentWeekRef = useMemo(() => getWeekRange(new Date()), []);

  // Filter states
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [preset, setPreset] = useState<PresetType>("ALL_TIME");
  const [fromDate, setFromDate] = useState<string>(initialFilters.fromDate);
  const [toDate, setToDate] = useState<string>(initialFilters.toDate);
  const [statusFilter, setStatusFilter] = useState<string>(initialFilters.status);
  const [searchQuery, setSearchQuery] = useState<string>(initialFilters.search);

  // Data states
  const [rows, setRows] = useState<FinanceLeaveRow[]>(initialRows);
  const [stats, setStats] = useState<FinanceLeaveStats>(initialStats);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Action / UI states
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<"SINGLE" | "BULK" | null>(
    null
  );
  const [rejectSingleId, setRejectSingleId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [viewDetailsRow, setViewDetailsRow] = useState<FinanceLeaveRow | null>(
    null
  );
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const currentNavWeek = useMemo(
    () => getWeekRange(selectedDate),
    [selectedDate]
  );

  const isActionable = (status: string) => status === "PENDING";

  const actionableRows = useMemo(
    () => rows.filter((r) => isActionable(r.status)),
    [rows]
  );

  // Refresh / Fetch data with filters
  const fetchData = async (
    customFrom: string | undefined,
    customTo: string | undefined,
    customStatus: string,
    customSearch: string
  ) => {
    setIsFetching(true);
    setMsg(null);
    try {
      const res = await getFinanceLeaves({
        fromDate: customFrom === "ALL_TIME" ? undefined : customFrom,
        toDate: customTo === "ALL_TIME" ? undefined : customTo,
        status: customStatus === "ALL" ? undefined : customStatus,
        search: customSearch.trim() ? customSearch.trim() : undefined,
      });

      if (res.success) {
        setRows(res.data.rows);
        setStats(res.data.stats);
        setSelectedIds([]);
      } else {
        setMsg({ type: "error", text: res.error });
      }
    } catch {
      setMsg({ type: "error", text: "Failed to load leave requests." });
    } finally {
      setIsFetching(false);
    }
  };

  // Handle Preset Changes
  const applyPreset = (newPreset: PresetType) => {
    setPreset(newPreset);
    let newFrom = fromDate;
    let newTo = toDate;

    if (newPreset === "ALL_TIME") {
      newFrom = "ALL_TIME";
      newTo = "ALL_TIME";
    } else if (newPreset === "THIS_MONTH") {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const formatDate = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
          d.getDate()
        ).padStart(2, "0")}`;
      newFrom = formatDate(firstDay);
      newTo = formatDate(lastDay);
    } else if (newPreset === "NEXT_30_DAYS") {
      const today = new Date();
      const next30 = new Date();
      next30.setDate(today.getDate() + 30);
      const formatDate = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
          d.getDate()
        ).padStart(2, "0")}`;
      newFrom = formatDate(today);
      newTo = formatDate(next30);
    } else if (newPreset === "CURRENT_WEEK") {
      const today = new Date();
      setSelectedDate(today);
      const range = getWeekRange(today);
      newFrom = range.startDateStr;
      newTo = range.endDateStr;
    } else if (newPreset === "LAST_WEEK") {
      const lastWeekDate = new Date();
      lastWeekDate.setDate(lastWeekDate.getDate() - 7);
      setSelectedDate(lastWeekDate);
      const range = getWeekRange(lastWeekDate);
      newFrom = range.startDateStr;
      newTo = range.endDateStr;
    }

    setFromDate(newFrom);
    setToDate(newTo);
    fetchData(newFrom, newTo, statusFilter, searchQuery);
  };

  // Navigate Week by Week (when in week/date mode)
  const handlePrevWeek = () => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 7);
    setSelectedDate(prev);
    const range = getWeekRange(prev);
    setPreset("CUSTOM");
    setFromDate(range.startDateStr);
    setToDate(range.endDateStr);
    fetchData(range.startDateStr, range.endDateStr, statusFilter, searchQuery);
  };

  const handleNextWeek = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 7);
    setSelectedDate(next);
    const range = getWeekRange(next);
    setPreset("CUSTOM");
    setFromDate(range.startDateStr);
    setToDate(range.endDateStr);
    fetchData(range.startDateStr, range.endDateStr, statusFilter, searchQuery);
  };

  // Status Filter change
  const handleStatusChange = (status: string) => {
    setStatusFilter(status);
    fetchData(fromDate, toDate, status, searchQuery);
  };

  // Search input change with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery !== initialFilters.search) {
        fetchData(fromDate, toDate, statusFilter, searchQuery);
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  // Reset all filters to default (All Time, All Status, No Search)
  const handleResetFilters = () => {
    setSelectedDate(new Date());
    setPreset("ALL_TIME");
    setFromDate("ALL_TIME");
    setToDate("ALL_TIME");
    setStatusFilter("ALL");
    setSearchQuery("");
    fetchData("ALL_TIME", "ALL_TIME", "ALL", "");
  };

  // Single Approve / Reject
  const applyDecision = (
    id: string,
    action: "APPROVE" | "REJECT",
    comments?: string
  ) => {
    setMsg(null);
    setPendingId(id);
    startTransition(async () => {
      const res = await submitFinanceLeaveDecision(id, { action, comments });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === id ? { ...r, status: res.data.status } : r
          )
        );
        if (viewDetailsRow && viewDetailsRow.id === id) {
          setViewDetailsRow((prev) =>
            prev ? { ...prev, status: res.data.status } : null
          );
        }
        setMsg({
          type: "success",
          text: `Leave request ${action === "APPROVE" ? "approved" : "rejected"} successfully.`,
        });
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
    });
  };

  // Bulk Approve
  const handleBulkApprove = () => {
    if (selectedIds.length === 0) return;
    setMsg(null);
    startTransition(async () => {
      const res = await submitFinanceBulkLeaveDecision(selectedIds, {
        action: "APPROVE",
      });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) =>
            selectedIds.includes(r.id) ? { ...r, status: "APPROVED" } : r
          )
        );
        setSelectedIds([]);
        setMsg({
          type: "success",
          text: `Successfully approved ${res.data.processed} leave request(s).`,
        });
      } else {
        setMsg({ type: "error", text: res.error });
      }
    });
  };

  // Bulk Reject Submit
  const handleBulkRejectSubmit = () => {
    if (selectedIds.length === 0 || !reason.trim()) return;
    setMsg(null);
    const idsToReject = [...selectedIds];
    setRejectTarget(null);

    startTransition(async () => {
      const res = await submitFinanceBulkLeaveDecision(idsToReject, {
        action: "REJECT",
        comments: reason.trim(),
      });
      if (res.success) {
        setRows((prev) =>
          prev.map((r) =>
            idsToReject.includes(r.id) ? { ...r, status: "REJECTED" } : r
          )
        );
        setSelectedIds([]);
        setReason("");
        setMsg({
          type: "success",
          text: `Successfully rejected ${res.data.processed} leave request(s).`,
        });
      } else {
        setMsg({ type: "error", text: res.error });
      }
    });
  };

  // Selection toggle
  const toggleSelectAll = () => {
    if (actionableRows.length === 0) return;
    if (selectedIds.length === actionableRows.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(actionableRows.map((r) => r.id));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const STATUS_OPTIONS = [
    { value: "ALL", label: "All Statuses" },
    { value: "PENDING", label: "Pending" },
    { value: "APPROVED", label: "Approved" },
    { value: "REJECTED", label: "Rejected" },
    { value: "CANCELLED", label: "Cancelled" },
  ];

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center justify-between rounded-xl border p-4 text-sm font-medium transition-all ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          <div className="flex items-center gap-3">
            {msg.type === "success" ? (
              <CheckCircle2 className="size-5 shrink-0" />
            ) : (
              <AlertCircle className="size-5 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/30">
          <div className="flex items-center justify-between">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
              Total Requests
            </span>
            <CalendarRange className="size-4 text-primary" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-foreground">
              {stats.totalCount}
            </span>
            <span className="text-xs text-muted-foreground">in current view</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-amber-500/30">
          <div className="flex items-center justify-between">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">
              Pending Finance Review
            </span>
            <Palmtree className="size-4 text-amber-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
              {stats.pendingCount}
            </span>
            <span className="text-xs text-muted-foreground">
              action required
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-emerald-500/30">
          <div className="flex items-center justify-between">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
              Approved
            </span>
            <CheckCheck className="size-4 text-emerald-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.approvedCount}
            </span>
            <span className="text-xs text-muted-foreground">
              finalized leaves
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/30">
          <div className="flex items-center justify-between">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
              Total Leave Days
            </span>
            <CalendarDays className="size-4 text-primary" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold tabular-nums text-foreground">
              {stats.totalDays}d
            </span>
            <span className="text-xs text-muted-foreground">
              {stats.totalCount > 0
                ? `~${(stats.totalDays / stats.totalCount).toFixed(1)}d avg`
                : "0 avg"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Filter & Navigation Bar */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-4">
        {/* Row 1: Week/Date Navigation & Presets */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-border bg-background p-1 shadow-xs">
              <button
                onClick={handlePrevWeek}
                disabled={isFetching || preset === "ALL_TIME"}
                title="Previous Week"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>

              <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-foreground">
                <Calendar className="size-3.5 text-primary" />
                <span>
                  {preset === "ALL_TIME"
                    ? "All Dates (No Range Limit)"
                    : preset === "THIS_MONTH"
                    ? `Month: ${new Date(fromDate).toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      })}`
                    : preset === "NEXT_30_DAYS"
                    ? "Next 30 Days"
                    : currentNavWeek.formattedLabel}
                </span>
              </div>

              <button
                onClick={handleNextWeek}
                disabled={isFetching || preset === "ALL_TIME"}
                title="Next Week"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          {/* Range Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground mr-1">
              Range:
            </span>
            {[
              { key: "ALL_TIME", label: "All Time" },
              { key: "THIS_MONTH", label: "This Month" },
              { key: "NEXT_30_DAYS", label: "Next 30 Days" },
              { key: "CURRENT_WEEK", label: "This Week" },
              { key: "LAST_WEEK", label: "Last Week" },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => applyPreset(item.key as PresetType)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  preset === item.key
                    ? "bg-primary/10 text-primary ring-1 ring-inset ring-primary/20 font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Search, Status Filter & Reset */}
        <div className="flex flex-col gap-3 pt-2 border-t border-border sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee name, code, email..."
              className="h-9 w-full rounded-xl border border-border bg-background pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden focus:ring-1 focus:ring-primary"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  fetchData(fromDate, toDate, statusFilter, "");
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium">
                Status:
              </span>
              <select
                value={statusFilter}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-hidden focus:ring-1 focus:ring-primary"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleResetFilters}
              title="Reset all filters to current week"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/30 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-xs font-semibold text-primary animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4" />
            <span>
              {selectedIds.length}{" "}
              {selectedIds.length === 1 ? "leave request" : "leave requests"}{" "}
              selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkApprove}
              disabled={isPending}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500"
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCheck className="size-3.5" />
              )}
              Approve Selected ({selectedIds.length})
            </button>
            <button
              onClick={() => {
                setRejectTarget("BULK");
                setReason("");
              }}
              disabled={isPending}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
            >
              <XCircle className="size-3.5" />
              Reject Selected ({selectedIds.length})
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground hover:bg-muted"
            >
              Deselect
            </button>
          </div>
        </div>
      )}

      {/* Leave Requests Table */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {isFetching && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-card/60 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground shadow-lg">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Updating leave requests...</span>
            </div>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="p-14 text-center">
            <CalendarDays className="mx-auto mb-3 size-10 text-muted-foreground/40" />
            <h4 className="text-base font-semibold text-foreground">
              No leave requests found
            </h4>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
              No employee leave requests match the selected date range, status, or search query.
            </p>
            <div className="mt-4">
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <Sparkles className="size-3.5" />
                Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={
                        actionableRows.length > 0 &&
                        selectedIds.length === actionableRows.length
                      }
                      onChange={toggleSelectAll}
                      disabled={actionableRows.length === 0}
                      className="size-3.5 rounded border-border text-primary focus:ring-primary disabled:opacity-30"
                    />
                  </th>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Period</th>
                  <th className="p-4 text-right">Days</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const isSelected = selectedIds.includes(r.id);
                  const isRowPending = isPending && pendingId === r.id;
                  const isRowActionable = isActionable(r.status);
                  const fromDateObj = new Date(r.fromDate);
                  const toDateObj = new Date(r.toDate);

                  return (
                    <tr
                      key={r.id}
                      className={`transition hover:bg-muted/40 ${
                        isSelected ? "bg-primary/5" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="p-4">
                        {isRowActionable ? (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(r.id)}
                            className="size-3.5 rounded border-border text-primary focus:ring-primary"
                          />
                        ) : (
                          <span className="inline-block size-3.5" />
                        )}
                      </td>

                      {/* Employee */}
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary ring-1 ring-primary/20">
                            {r.employeeName
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{r.employeeName}</span>
                              {r.employeeCode && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  ({r.employeeCode})
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                              {r.departmentName && (
                                <span className="flex items-center gap-1">
                                  <Building2 className="size-3" />
                                  {r.departmentName}
                                </span>
                              )}
                              {r.designationName && (
                                <span>• {r.designationName}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Leave Type */}
                      <td className="p-4">
                        <span className="font-semibold text-foreground">
                          {r.leaveType}
                        </span>
                        <div className="text-[10px] text-muted-foreground">
                          {r.isPaid ? "Paid Leave" : "Unpaid Leave"}
                        </div>
                      </td>

                      {/* Period */}
                      <td className="p-4 text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {fromDateObj.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          –{" "}
                          {toDateObj.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          Requested on{" "}
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      {/* Days */}
                      <td className="p-4 text-right">
                        <span className="font-bold tabular-nums text-sm text-foreground">
                          {r.totalDays} {r.totalDays === 1 ? "day" : "days"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                            STATUS_BADGE[r.status] ?? STATUS_BADGE.PENDING
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="p-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewDetailsRow(r)}
                            title="View leave details"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition hover:bg-muted"
                          >
                            <Eye className="size-3.5" />
                            Details
                          </button>

                          {isRowActionable ? (
                            <>
                              <button
                                onClick={() => applyDecision(r.id, "APPROVE")}
                                disabled={isPending}
                                title="Approve Leave"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-50 dark:bg-emerald-500"
                              >
                                {isRowPending ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <CheckCheck className="size-3" />
                                )}
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setRejectTarget("SINGLE");
                                  setRejectSingleId(r.id);
                                  setReason("");
                                }}
                                disabled={isPending}
                                title="Reject Leave"
                                className="cursor-pointer rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </>
                          ) : r.status === "APPROVED" ? (
                            <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3" /> Approved
                            </span>
                          ) : r.status === "REJECTED" ? (
                            <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              <XCircle className="size-3" /> Rejected
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground italic px-2 py-0.5">
                              {r.status}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {viewDetailsRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => setViewDetailsRow(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Leave details"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <p className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Leave Request Details
                </p>
                <h3 className="text-lg font-bold text-foreground mt-0.5">
                  {viewDetailsRow.employeeName}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {viewDetailsRow.departmentName || "General Department"}
                  {viewDetailsRow.designationName &&
                    ` • ${viewDetailsRow.designationName}`}
                </p>
              </div>
              <button
                onClick={() => setViewDetailsRow(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/20 p-3">
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase tracking-wider">
                    Leave Type
                  </span>
                  <span className="font-semibold text-foreground">
                    {viewDetailsRow.leaveType}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase tracking-wider">
                    Total Duration
                  </span>
                  <span className="font-bold text-foreground">
                    {viewDetailsRow.totalDays}{" "}
                    {viewDetailsRow.totalDays === 1 ? "day" : "days"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase tracking-wider">
                    From Date
                  </span>
                  <span className="font-medium text-foreground">
                    {new Date(viewDetailsRow.fromDate).toLocaleDateString(
                      "en-US",
                      {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase tracking-wider">
                    To Date
                  </span>
                  <span className="font-medium text-foreground">
                    {new Date(viewDetailsRow.toDate).toLocaleDateString(
                      "en-US",
                      {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }
                    )}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-muted-foreground block text-[10px] uppercase tracking-wider mb-1">
                  Reason for leave
                </span>
                <div className="rounded-xl border border-border bg-background p-3 text-foreground leading-relaxed">
                  {viewDetailsRow.reason}
                </div>
              </div>

              {viewDetailsRow.approvedByName && (
                <div className="text-[11px] text-muted-foreground">
                  Approved by:{" "}
                  <span className="font-medium text-foreground">
                    {viewDetailsRow.approvedByName}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Status:</span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                    STATUS_BADGE[viewDetailsRow.status] ?? STATUS_BADGE.PENDING
                  }`}
                >
                  {viewDetailsRow.status}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewDetailsRow(null)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Close
                </button>
                {isActionable(viewDetailsRow.status) && (
                  <>
                    <button
                      onClick={() => {
                        const id = viewDetailsRow.id;
                        setViewDetailsRow(null);
                        setRejectTarget("SINGLE");
                        setRejectSingleId(id);
                        setReason("");
                      }}
                      className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => {
                        applyDecision(viewDetailsRow.id, "APPROVE");
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600/90 dark:bg-emerald-500"
                    >
                      Approve Leave
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal (Single / Bulk) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in"
          onClick={() => setRejectTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reject leave request"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <h4 className="text-base font-bold text-foreground">
              {rejectTarget === "BULK"
                ? `Reject ${selectedIds.length} Selected Leave Request(s)`
                : "Reject Leave Request"}
            </h4>
            <p className="text-xs text-muted-foreground">
              Please specify the reason for this finance rejection. This comment
              will be recorded in the audit trail.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for rejection (required)..."
              className="h-24 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-destructive focus:outline-hidden focus:ring-1 focus:ring-destructive"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                disabled={reason.trim().length === 0 || isPending}
                onClick={() => {
                  if (rejectTarget === "BULK") {
                    handleBulkRejectSubmit();
                  } else if (rejectSingleId) {
                    const id = rejectSingleId;
                    setRejectTarget(null);
                    setRejectSingleId(null);
                    applyDecision(id, "REJECT", reason.trim());
                  }
                }}
                className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  "Confirm Reject"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
