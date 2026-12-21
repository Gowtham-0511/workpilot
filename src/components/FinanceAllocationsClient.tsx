"use client";

import { roundSharesToWhole } from "@/lib/allocations/shares";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import {
  scaleEmployeeAllocations,
  updateEmployeeAllocations,
  type FinanceEmployeeAllocations,
} from "../actions/finance-allocations";
import {
  PieChart,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  ChevronDown,
  Scale,
  Sliders,
  Sparkles,
  Layers,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface Props {
  initialEmployees: FinanceEmployeeAllocations[];
  viewMode?: "cards" | "table";
}

type Status = "bench" | "over" | "under" | "ok";

function statusOf(emp: FinanceEmployeeAllocations): Status {
  if (emp.lines.length === 0 || emp.total === 0) return "bench";
  if (emp.total > 100) return "over";
  if (emp.total < 100) return "under";
  return "ok";
}

const STATUS_BADGE: Record<Status, string> = {
  bench: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  over: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  under: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  ok: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
};

const STATUS_LABEL: Record<Status, string> = {
  bench: "100% On Bench",
  over: "Over Capacity",
  under: "Partially Allocated",
  ok: "100% Balanced",
};

const PAGE_SIZE = 10;

export default function FinanceAllocationsClient({
  initialEmployees,
  viewMode = "cards",
}: Props) {
  const [employees, setEmployees] =
    useState<FinanceEmployeeAllocations[]>(initialEmployees);

  useEffect(() => {
    setEmployees(initialEmployees);
  }, [initialEmployees]);

  const [expanded, setExpanded] = useState<string | null>(
    initialEmployees.find((e) => e.total > 100)?.employeeId ?? null
  );

  // Modal States
  const [splitEditingEmp, setSplitEditingEmp] =
    useState<FinanceEmployeeAllocations | null>(null);
  const [splitValues, setSplitValues] = useState<Record<string, number>>({});
  const [confirmScaleEmployee, setConfirmScaleEmployee] =
    useState<FinanceEmployeeAllocations | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Proportional Scale to 100%
  const performScale = (employeeId: string) => {
    setMsg(null);
    setPendingId(employeeId);
    startTransition(async () => {
      const res = await scaleEmployeeAllocations({ employeeId });
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.employeeId === employeeId ? res.data.employee : e
          )
        );
        setMsg({
          type: "success",
          text: `${res.data.employee.employeeName}'s allocations rebalanced to 100%.`,
        });
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
      setConfirmScaleEmployee(null);
    });
  };

  // Open custom split modal
  const openSplitEditor = (emp: FinanceEmployeeAllocations) => {
    const initialMap: Record<string, number> = {};
    for (const line of emp.lines) {
      initialMap[line.id] = line.allocationPercentage;
    }
    setSplitValues(initialMap);
    setSplitEditingEmp(emp);
  };

  // Split evenly across assigned projects
  const handleSplitEvenly = () => {
    if (!splitEditingEmp || splitEditingEmp.lines.length === 0) return;
    const n = splitEditingEmp.lines.length;
    const equalShare = Math.floor(100 / n);
    const remainder = 100 - equalShare * n;

    const newMap: Record<string, number> = {};
    splitEditingEmp.lines.forEach((line, idx) => {
      newMap[line.id] = equalShare + (idx === 0 ? remainder : 0);
    });
    setSplitValues(newMap);
  };

  // Save custom multi-project split
  const handleSaveSplit = () => {
    if (!splitEditingEmp) return;
    setMsg(null);
    setPendingId("modal-split");
    startTransition(async () => {
      const payload = {
        employeeId: splitEditingEmp.employeeId,
        allocations: splitEditingEmp.lines.map((l) => ({
          id: l.id,
          allocationPercentage: splitValues[l.id] ?? l.allocationPercentage,
        })),
      };

      const res = await updateEmployeeAllocations(payload);
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.employeeId === splitEditingEmp.employeeId ? res.data.employee : e
          )
        );
        setMsg({
          type: "success",
          text: `Updated project allocation split for ${res.data.employee.employeeName}.`,
        });
        setSplitEditingEmp(null);
      } else {
        setMsg({ type: "error", text: res.error });
      }
      setPendingId(null);
    });
  };

  const splitTotal = splitEditingEmp
    ? splitEditingEmp.lines.reduce(
        (sum, l) => sum + (splitValues[l.id] || 0),
        0
      )
    : 0;
  const splitBench = Math.max(0, 100 - splitTotal);

  const totalPages = Math.ceil(employees.length / PAGE_SIZE) || 1;
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return employees.slice(start, start + PAGE_SIZE);
  }, [employees, currentPage]);

  if (employees.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
        <PieChart className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No employees found
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No active employees match your search or filter criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toast / Message Banner */}
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center justify-between rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {msg.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4 shrink-0" />
            )}
            <span className="font-medium">{msg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMsg(null)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Cards View Mode */}
      {viewMode === "cards" && (
        <div className="space-y-3">
          {paginatedEmployees.map((emp) => {
            const status = statusOf(emp);
            const isOpen = expanded === emp.employeeId;
            const busy = isPending && pendingId === emp.employeeId;
            const benchPct = Math.max(0, 100 - emp.total);
            const isMulti = emp.lines.length > 1;

            return (
              <div
                key={emp.employeeId}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all hover:border-border/80"
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  {/* Employee Info Button */}
                  <button
                    onClick={() => setExpanded(isOpen ? null : emp.employeeId)}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted font-mono text-xs font-bold text-foreground">
                      {emp.employeeName
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {emp.employeeName}
                      </p>
                      <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                        <span>{emp.employeeCode}</span>
                        <span>•</span>
                        <span>
                          {emp.lines.length === 0
                            ? "On Bench"
                            : `${emp.lines.length} Project${
                                emp.lines.length > 1 ? "s" : ""
                              }`}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Allocation Health Gauge & Actions */}
                  <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                    <div className="w-40 sm:w-48">
                      <div className="flex justify-between text-xs font-medium mb-1 font-mono">
                        <span className="text-muted-foreground">
                          {emp.total}% Staffed
                        </span>
                        <span
                          className={
                            status === "over"
                              ? "text-rose-600 dark:text-rose-400 font-bold"
                              : "text-muted-foreground"
                          }
                        >
                          {benchPct > 0 ? `${benchPct}% Bench` : "0% Bench"}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            status === "over"
                              ? "bg-rose-500"
                              : status === "ok"
                                ? "bg-emerald-500"
                                : "bg-primary"
                          }`}
                          style={{ width: `${Math.min(100, emp.total)}%` }}
                        />
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className={`font-medium text-xs ${STATUS_BADGE[status]}`}
                    >
                      {STATUS_LABEL[status]}
                    </Badge>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2">
                      {status === "over" && (
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={busy}
                          onClick={() => setConfirmScaleEmployee(emp)}
                          className="h-8 gap-1.5 text-xs shadow-xs"
                        >
                          {busy ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Scale className="size-3.5" />
                          )}
                          <span>Scale to 100%</span>
                        </Button>
                      )}

                      {isMulti && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openSplitEditor(emp)}
                          className="h-8 gap-1.5 text-xs border-border hover:bg-muted"
                        >
                          <Sliders className="size-3.5 text-muted-foreground" />
                          <span>Custom Split</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Accordion: Allocation breakdown */}
                {isOpen && (
                  <div className="border-t border-border bg-muted/15 p-4 sm:p-5 space-y-3">
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground font-mono">
                      Active Project Lines ({emp.lines.length})
                    </h5>

                    {emp.lines.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        This employee is currently not assigned to any project and remains 100% available on the Bench pool.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {emp.lines.map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <span className="font-mono text-[10px] font-bold text-primary mr-1.5">
                                {l.projectCode}
                              </span>
                              <span className="font-semibold text-foreground truncate">
                                {l.projectName}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-foreground shrink-0 bg-muted px-2 py-0.5 rounded-md">
                              {l.allocationPercentage}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Table View Mode */}
      {viewMode === "table" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Employee &amp; Code
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Capacity Status
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                    Total Staffed %
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold text-right">
                    Bench Available %
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Active Projects
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {paginatedEmployees.map((emp) => {
                  const status = statusOf(emp);
                  const benchPct = Math.max(0, 100 - emp.total);

                  return (
                    <tr key={emp.employeeId} className="transition hover:bg-muted/30">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-foreground">
                          {emp.employeeName}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {emp.employeeCode}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`font-medium text-[10px] ${STATUS_BADGE[status]}`}
                        >
                          {STATUS_LABEL[status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-foreground">
                        <span
                          className={
                            status === "over"
                              ? "text-rose-600 dark:text-rose-400 font-bold"
                              : ""
                          }
                        >
                          {emp.total}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-muted-foreground">
                        {benchPct}%
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {emp.lines.length === 0 ? (
                            <span className="text-muted-foreground font-mono text-[11px]">
                              100% Bench Pool
                            </span>
                          ) : (
                            emp.lines.map((l) => (
                              <span
                                key={l.id}
                                className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono border border-border"
                              >
                                <strong>{l.projectCode}</strong>
                                <span>{l.allocationPercentage}%</span>
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {status === "over" && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setConfirmScaleEmployee(emp)}
                              className="h-7 text-xs px-2"
                            >
                              <Scale className="size-3 mr-1" />
                              <span>Scale 100%</span>
                            </Button>
                          )}
                          {emp.lines.length > 1 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openSplitEditor(emp)}
                              className="h-7 text-xs px-2"
                            >
                              <Sliders className="size-3 mr-1" />
                              <span>Split</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-xs shadow-2xs">
          <span className="text-muted-foreground font-mono text-[11px]">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, employees.length)} of{" "}
            {employees.length} employees
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="h-8 gap-1 text-xs"
            >
              <ChevronLeft className="size-3.5" />
              <span>Previous</span>
            </Button>
            <span className="px-2 font-mono font-semibold text-foreground text-xs">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="h-8 gap-1 text-xs"
            >
              <span>Next</span>
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* ─── Proportional Scale Confirmation Dialog ─── */}
      <Dialog
        open={Boolean(confirmScaleEmployee)}
        onOpenChange={(open) => !open && !isPending && setConfirmScaleEmployee(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md overflow-y-auto overflow-x-hidden p-6">
          <DialogHeader className="text-left space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Scale className="size-5" />
              </div>
              <DialogTitle className="text-base font-bold text-foreground">
                Proportionally Rebalance to 100%
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Rebalance{" "}
              <strong className="text-foreground">
                {confirmScaleEmployee?.employeeName}
              </strong>
              &apos;s active project allocations from{" "}
              <strong className="text-rose-600 dark:text-rose-400 font-mono">
                {confirmScaleEmployee?.total}%
              </strong>{" "}
              down to exactly{" "}
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                100.00%
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          {confirmScaleEmployee && (
            <div className="my-2 space-y-3 text-xs">
              <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
                <p className="font-semibold text-foreground">
                  Proportional Split Preview:
                </p>
                <div className="space-y-1.5">
                  {confirmScaleEmployee.lines.map((l, lineIndex, lines) => {
                    // Same rounding as the saved result, so the preview adds up to 100%.
                    const estimatedPct = roundSharesToWhole(
                      lines.map((line) => (confirmScaleEmployee.total > 0 ? (line.allocationPercentage / confirmScaleEmployee.total) * 100 : 100 / lines.length))
                    )[lineIndex];

                    return (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-lg bg-background p-2 border border-border/60 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {l.projectCode} — {l.projectName}
                        </span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-muted-foreground line-through">
                            {l.allocationPercentage}%
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <span className="font-bold text-primary">
                            ~{estimatedPct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Uses the standard largest-remainder algorithm to reconcile exact hundredths of a percent without rounding drift.
              </p>
            </div>
          )}

          <DialogFooter className="mx-0 mb-0 mt-4 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setConfirmScaleEmployee(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => {
                if (confirmScaleEmployee) {
                  performScale(confirmScaleEmployee.employeeId);
                }
              }}
            >
              {isPending ? "Rebalancing…" : "Confirm Rebalance to 100%"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Custom Multi-Project Split Rebalancing Modal ─── */}
      <Dialog
        open={Boolean(splitEditingEmp)}
        onOpenChange={(open) => !open && !isPending && setSplitEditingEmp(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6">
          <DialogHeader className="text-left space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Sliders className="size-4" />
              </span>
              <DialogTitle className="text-base font-bold text-foreground">
                Custom Multi-Project Split
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Manually balance project allocation percentages for{" "}
              <strong className="text-foreground">
                {splitEditingEmp?.employeeName}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          {splitEditingEmp && (
            <div className="space-y-4 my-2 text-xs">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-muted-foreground">
                  Quick Actions:
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSplitEvenly}
                  className="h-7 text-xs"
                >
                  Split Evenly (~{Math.floor(100 / splitEditingEmp.lines.length)}% each)
                </Button>
              </div>

              {/* Sliders List */}
              <div className="space-y-3.5 max-h-60 overflow-y-auto pr-1">
                {splitEditingEmp.lines.map((line) => {
                  const val = splitValues[line.id] ?? line.allocationPercentage;

                  return (
                    <div
                      key={line.id}
                      className="rounded-xl border border-border bg-card p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-mono text-[10px] font-bold text-primary mr-1.5">
                            {line.projectCode}
                          </span>
                          <span className="font-semibold text-foreground">
                            {line.projectName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={val}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              setSplitValues((prev) => ({
                                ...prev,
                                [line.id]: num,
                              }));
                            }}
                            className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs font-bold text-foreground focus:ring-1 focus:ring-primary/40"
                          />
                          <span className="text-xs font-semibold text-muted-foreground">
                            %
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={val}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          setSplitValues((prev) => ({
                            ...prev,
                            [line.id]: num,
                          }));
                        }}
                        className="h-1.5 w-full cursor-pointer accent-primary"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Total & Bench Balance Gauge */}
              <div className="rounded-xl border border-border bg-card p-3 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">
                    Total Staffed Allocation:
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      splitTotal === 100
                        ? "text-emerald-600 dark:text-emerald-400"
                        : splitTotal > 100
                          ? "text-destructive"
                          : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {splitTotal}%
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">
                    Remaining on Bench:
                  </span>
                  <span className="font-mono text-foreground font-bold">
                    {splitBench}%
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    style={{ width: `${Math.min(100, splitTotal)}%` }}
                    className={`h-full transition-all duration-300 ${
                      splitTotal > 100 ? "bg-destructive" : "bg-primary"
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="mx-0 mb-0 mt-4 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setSplitEditingEmp(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveSplit}
              disabled={isPending || splitTotal === 0}
            >
              {isPending && pendingId === "modal-split" ? (
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
              ) : (
                <CheckCircle2 className="size-3.5 mr-1.5" />
              )}
              <span>Save Allocation Split</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
