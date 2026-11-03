"use client";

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
} from "lucide-react";

interface Props {
  initialEmployees: FinanceEmployeeAllocations[];
}

type Status = "bench" | "over" | "under" | "ok";

function statusOf(emp: FinanceEmployeeAllocations): Status {
  if (emp.lines.length === 0 || emp.total === 0) return "bench";
  if (emp.total > 100) return "over";
  if (emp.total < 100) return "under";
  return "ok";
}

const STATUS_BADGE: Record<Status, string> = {
  bench: "bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-400",
  over: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  under: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  ok: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
};

const STATUS_LABEL: Record<Status, string> = {
  bench: "100% On Bench",
  over: "Over capacity",
  under: "Partially Allocated",
  ok: "100% Balanced",
};

const PROJECT_PALETTE = [
  "bg-primary text-primary-foreground",
  "bg-teal-500 text-white",
  "bg-indigo-500 text-white",
  "bg-purple-500 text-white",
  "bg-amber-500 text-white",
];

const PAGE_SIZE = 10;

export default function FinanceAllocationsClient({ initialEmployees }: Props) {
  const [employees, setEmployees] =
    useState<FinanceEmployeeAllocations[]>(initialEmployees);

  useEffect(() => {
    setEmployees(initialEmployees);
  }, [initialEmployees]);

  const [expanded, setExpanded] = useState<string | null>(
    initialEmployees.find((e) => e.total > 100)?.employeeId ?? null
  );
  const [splitEditingEmp, setSplitEditingEmp] =
    useState<FinanceEmployeeAllocations | null>(null);
  const [splitValues, setSplitValues] = useState<Record<string, number>>({});
  const [currentPage, setCurrentPage] = useState(1);

  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Proportional Scale to 100%
  const scale = (employeeId: string) => {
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
    });
  };

  // Open custom split modal/drawer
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
      <div className="rounded-2xl border border-border bg-card p-12 text-center">
        <PieChart className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No employees found
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No active employees match your search or filter.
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

      {/* Workforce Roster */}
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
                {/* Employee Info */}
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
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted font-clock text-xs font-bold text-foreground">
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
                    <p className="truncate font-clock text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {emp.employeeCode || "EMP"} ·{" "}
                      {emp.lines.length === 0
                        ? "0 projects (Full Bench)"
                        : `${emp.lines.length} project${
                            emp.lines.length === 1 ? "" : "s"
                          }`}
                    </p>
                  </div>
                </button>

                {/* Capacity Bar Preview */}
                <div className="w-full sm:w-48">
                  <div className="mb-1 flex justify-between font-clock text-[10px] font-semibold text-muted-foreground">
                    <span>
                      {emp.total > 0 ? `${emp.total}% Assigned` : "0% Assigned"}
                    </span>
                    <span>{benchPct > 0 ? `${benchPct}% Bench` : "0% Bench"}</span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                    {emp.lines.map((line, idx) => (
                      <div
                        key={line.id}
                        style={{ width: `${Math.min(100, line.allocationPercentage)}%` }}
                        className={`h-full ${
                          PROJECT_PALETTE[idx % PROJECT_PALETTE.length]
                        }`}
                        title={`${line.projectName}: ${line.allocationPercentage}%`}
                      />
                    ))}
                    {benchPct > 0 && (
                      <div
                        style={{ width: `${benchPct}%` }}
                        className="h-full bg-slate-300 dark:bg-slate-700"
                        title={`Bench: ${benchPct}%`}
                      />
                    )}
                  </div>
                </div>

                {/* Status Badge */}
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${STATUS_BADGE[status]}`}
                  >
                    {status === "ok" ? (
                      <CheckCircle2 className="size-3" />
                    ) : status === "bench" ? (
                      <Sparkles className="size-3" />
                    ) : (
                      <AlertTriangle className="size-3" />
                    )}
                    {STATUS_LABEL[status]}
                  </span>

                  {/* Actions: Multi-Project Adjust Split vs Scale to 100% */}
                  {isMulti && (
                    <button
                      onClick={() => openSplitEditor(emp)}
                      disabled={isPending}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Adjust allocation split between projects"
                    >
                      <Sliders className="size-3" />
                      Adjust Split
                    </button>
                  )}

                  {emp.total !== 100 && emp.lines.length > 0 && (
                    <button
                      onClick={() => scale(emp.employeeId)}
                      disabled={isPending}
                      title="Proportionally scale allocations to 100%"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Scale className="size-3" />
                      )}
                      Scale 100%
                    </button>
                  )}
                </div>
              </div>

              {/* Collapsible Details */}
              {isOpen && (
                <div className="border-t border-border bg-muted/20 p-4">
                  {emp.lines.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-card p-4 text-center">
                      <p className="text-xs font-semibold text-foreground">
                        Available 100% on Bench
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        This employee has not been allocated to any active projects yet. You can assign them from the &quot;By Project&quot; tab.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <h5 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Project Breakdown
                      </h5>
                      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                        {emp.lines.map((line, idx) => (
                          <li
                            key={line.id}
                            className="flex items-center justify-between p-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`size-2.5 rounded-full ${
                                  PROJECT_PALETTE[idx % PROJECT_PALETTE.length]
                                }`}
                              />
                              <div>
                                <span className="font-semibold text-foreground">
                                  {line.projectName}
                                </span>
                                <span className="ml-2 font-clock text-[0.65rem] font-bold uppercase text-muted-foreground">
                                  {line.projectCode}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{
                                    width: `${Math.min(100, line.allocationPercentage)}%`,
                                  }}
                                />
                              </div>
                              <span className="font-clock font-bold text-foreground">
                                {line.allocationPercentage}%
                              </span>
                            </div>
                          </li>
                        ))}
                        {benchPct > 0 && (
                          <li className="flex items-center justify-between bg-muted/30 p-3 text-xs text-muted-foreground">
                            <div className="flex items-center gap-2.5">
                              <span className="size-2.5 rounded-full bg-slate-400" />
                              <span className="font-medium">Remaining Bench Capacity</span>
                            </div>
                            <span className="font-clock font-bold">{benchPct}%</span>
                          </li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {employees.length > PAGE_SIZE && (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-xs shadow-2xs">
          <span className="text-muted-foreground">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, employees.length)} of{" "}
            {employees.length} employees
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft className="size-3.5" />
              Previous
            </button>
            <span className="text-xs font-semibold text-foreground">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40"
            >
              Next
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Multi-Project Split Balancer Modal */}
      {splitEditingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Layers className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Multi-Project Allocation Balancer
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {splitEditingEmp.employeeName} ({splitEditingEmp.lines.length} projects)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSplitEditingEmp(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="my-5 space-y-4">
              {/* Quick Actions */}
              <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  Quick Actions:
                </span>
                <button
                  type="button"
                  onClick={handleSplitEvenly}
                  className="rounded-lg bg-background px-3 py-1 text-xs font-semibold shadow-2xs hover:bg-muted border border-border"
                >
                  Split Evenly ({Math.floor(100 / splitEditingEmp.lines.length)}% each)
                </button>
              </div>

              {/* Sliders / Number Inputs per Project */}
              <div className="space-y-3">
                {splitEditingEmp.lines.map((line) => {
                  const val = splitValues[line.id] ?? line.allocationPercentage;
                  return (
                    <div
                      key={line.id}
                      className="rounded-xl border border-border bg-muted/10 p-3"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-foreground">
                          {line.projectName} ({line.projectCode})
                        </span>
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
                            className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs font-bold text-foreground focus:ring-2 focus:ring-primary/40"
                          />
                          <span className="text-xs font-semibold text-muted-foreground">%</span>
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
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Total Project Allocation:</span>
                  <span
                    className={
                      splitTotal === 100
                        ? "text-emerald-600 dark:text-emerald-400 font-bold"
                        : splitTotal > 100
                        ? "text-destructive font-bold"
                        : "text-amber-600 dark:text-amber-400 font-bold"
                    }
                  >
                    {splitTotal}%
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold mt-1">
                  <span className="text-muted-foreground">Remaining on Bench:</span>
                  <span className="text-foreground font-bold">{splitBench}%</span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    style={{ width: `${Math.min(100, splitTotal)}%` }}
                    className={`h-full ${
                      splitTotal > 100 ? "bg-destructive" : "bg-primary"
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setSplitEditingEmp(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSplit}
                disabled={isPending || splitTotal === 0}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending && pendingId === "modal-split" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                Save Allocation Split
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
