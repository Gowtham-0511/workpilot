"use client";

import React, { useState, useTransition } from "react";
import {
  scaleEmployeeAllocations,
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
} from "lucide-react";

interface Props {
  initialEmployees: FinanceEmployeeAllocations[];
}

type Status = "over" | "under" | "ok";

function statusOf(total: number): Status {
  if (total > 100) return "over";
  if (total < 100) return "under";
  return "ok";
}

const STATUS_BADGE: Record<Status, string> = {
  over: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  under: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  ok: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
};

const STATUS_LABEL: Record<Status, string> = {
  over: "Over capacity",
  under: "Under capacity",
  ok: "Balanced",
};

export default function FinanceAllocationsClient({ initialEmployees }: Props) {
  const [employees, setEmployees] =
    useState<FinanceEmployeeAllocations[]>(initialEmployees);
  const [expanded, setExpanded] = useState<string | null>(
    initialEmployees.find((e) => e.total > 100)?.employeeId ?? null
  );
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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

  if (employees.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center">
        <PieChart className="mx-auto mb-3 size-8 text-muted-foreground/50" />
        <h4 className="text-sm font-semibold text-foreground">
          No active allocations
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          No employees currently have active project allocations.
        </p>
      </div>
    );
  }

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

      <div className="space-y-3">
        {employees.map((emp) => {
          const status = statusOf(emp.total);
          const isOpen = expanded === emp.employeeId;
          const busy = isPending && pendingId === emp.employeeId;
          return (
            <div
              key={emp.employeeId}
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-4 p-4">
                <button
                  onClick={() =>
                    setExpanded(isOpen ? null : emp.employeeId)
                  }
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                >
                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {emp.employeeName}
                    </p>
                    <p className="truncate font-clock text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {emp.employeeCode} · {emp.lines.length} project
                      {emp.lines.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </button>

                <span className="font-clock text-xl font-semibold tabular-nums text-foreground">
                  {emp.total}%
                </span>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${STATUS_BADGE[status]}`}
                >
                  {status === "ok" ? (
                    <CheckCircle2 className="size-3" />
                  ) : (
                    <AlertTriangle className="size-3" />
                  )}
                  {STATUS_LABEL[status]}
                </span>

                <button
                  onClick={() => scale(emp.employeeId)}
                  disabled={isPending || status === "ok"}
                  title={
                    status === "ok"
                      ? "Already balanced at 100%"
                      : "Rebalance this employee's allocations to total 100%"
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Scale className="size-3.5" />
                  )}
                  Scale to 100%
                </button>
              </div>

              {isOpen && (
                <div className="border-t border-border bg-muted/30 px-4 py-3">
                  <ul className="space-y-2">
                    {emp.lines.map((line) => (
                      <li
                        key={line.id}
                        className="flex items-center gap-3 text-xs"
                      >
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {line.projectName}
                          <span className="ml-2 font-clock text-[0.6rem] uppercase tracking-[0.1em] text-muted-foreground">
                            {line.projectCode}
                          </span>
                        </span>
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, line.allocationPercentage)}%`,
                            }}
                          />
                        </div>
                        <span className="w-14 text-right font-clock font-semibold tabular-nums text-foreground">
                          {line.allocationPercentage}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
