"use client";

import React, { useState, useTransition } from "react";
import { upsertEmployeeAllocations } from "../actions/tmg";
import {
  User,
  Globe,
  Building2,
  Plus,
  Trash2,
  Percent,
  Check,
  AlertCircle,
  Loader2,
  Search,
} from "lucide-react";

interface EmployeeAllocationClientProps {
  employees: any[];
  projects: any[];
  managers: any[];
  isReadOnly: boolean;
}

const cellInput =
  "w-full rounded-lg border border-input bg-background px-2 py-1.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition disabled:opacity-60";

export default function EmployeeAllocationClient({
  employees,
  projects,
  managers,
  isReadOnly,
}: EmployeeAllocationClientProps) {
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isPending, startTransition] = useTransition();

  const [allocations, setAllocations] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const activeEmployee = employees.find((e) => e.id === selectedEmpId);

  const handleSelectEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    setErrorMsg("");
    setSuccessMsg("");

    const emp = employees.find((e) => e.id === empId);
    if (emp) {
      const projectAllocs = emp.employeeAllocations
        .filter((a: any) => a.allocationStatus === "PROJECT" && a.isActive)
        .map((a: any) => ({
          projectId: a.projectId || "",
          allocationPercentage: Number(a.allocationPercentage),
          reportingManagerId: a.reportingManagerId,
          startDate: a.startDate
            ? new Date(a.startDate).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
          endDate: a.endDate
            ? new Date(a.endDate).toISOString().split("T")[0]
            : "",
        }));
      setAllocations(projectAllocs);
    } else {
      setAllocations([]);
    }
  };

  const handleAddRow = () => {
    const defaultProj = projects.length > 0 ? projects[0].id : "";
    const defaultMgr = managers.length > 0 ? managers[0].id : "";
    setAllocations((prev) => [
      ...prev,
      {
        projectId: defaultProj,
        allocationPercentage: 10,
        reportingManagerId: defaultMgr,
        startDate: new Date().toISOString().split("T")[0],
        endDate: "",
      },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    setAllocations((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateRow = (idx: number, field: string, value: any) => {
    setAllocations((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const totalPercentage = allocations.reduce(
    (sum, row) => sum + (Number(row.allocationPercentage) || 0),
    0
  );
  const benchPercentage = 100 - totalPercentage;

  const handleSave = () => {
    if (isReadOnly) return;
    if (!selectedEmpId) return;

    if (totalPercentage > 100) {
      setErrorMsg("Total allocation cannot exceed 100%.");
      return;
    }

    startTransition(async () => {
      const res = await upsertEmployeeAllocations(selectedEmpId, allocations);
      if (res.success) {
        setSuccessMsg("Allocations saved.");
        setErrorMsg("");
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Failed to save allocations.");
      }
    });
  };

  const filteredEmployees = employees.filter((e) => {
    const fullName =
      `${e.firstName} ${e.lastName} ${e.displayName}`.toLowerCase();
    return (
      fullName.includes(searchTerm.toLowerCase()) ||
      e.employeeCode.includes(searchTerm)
    );
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      {/* Employee Search & Selector */}
      <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-1">
        <h3 className="mb-3 text-sm font-bold text-foreground">
          Select Employee
        </h3>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search employee..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search employees"
            className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          />
        </div>
        <div className="wp-scroll max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {filteredEmployees.length === 0 ? (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">
              No employees found.
            </p>
          ) : (
            filteredEmployees.map((e) => {
              const selected = selectedEmpId === e.id;
              return (
                <button
                  key={e.id}
                  onClick={() => handleSelectEmployee(e.id)}
                  aria-pressed={selected}
                  className={`block w-full cursor-pointer rounded-lg border p-2.5 text-left text-xs transition ${
                    selected
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border bg-muted/30 text-foreground hover:bg-muted"
                  }`}
                >
                  <div className="font-bold">{e.displayName}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {e.employeeCode} · {e.designation?.name}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Allocation Panel */}
      <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-3">
        {!activeEmployee ? (
          <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <User className="size-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-foreground">
              No employee selected
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick an employee from the left to manage their allocations.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header info */}
            <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground">
                  {activeEmployee.displayName}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Globe className="size-3.5" />
                    {activeEmployee.country?.name || "India"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Building2 className="size-3.5" />
                    {activeEmployee.department?.name || "Delivery"}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Allocated
                </span>
                <span
                  className={`mt-0.5 block text-2xl font-extrabold tabular-nums ${
                    totalPercentage > 100
                      ? "text-destructive"
                      : "text-foreground"
                  }`}
                >
                  {totalPercentage}%
                </span>
              </div>
            </div>

            {/* Notifications */}
            {successMsg && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs font-medium text-emerald-700 dark:text-emerald-300"
              >
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            {/* Allocations Table */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Current Allocations
                </h4>
                {!isReadOnly && (
                  <button
                    onClick={handleAddRow}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
                  >
                    <Plus className="size-3.5" />
                    Add Allocation
                  </button>
                )}
              </div>

              {allocations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/20 py-10 text-center text-xs text-muted-foreground">
                  No active project allocations — this employee is 100% on bench.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pr-3 font-bold">Project</th>
                        <th className="w-28 px-3 py-2.5 font-bold">
                          Percentage
                        </th>
                        <th className="px-3 py-2.5 font-bold">Manager</th>
                        <th className="w-32 px-3 py-2.5 font-bold">Start</th>
                        <th className="w-32 px-3 py-2.5 font-bold">End</th>
                        {!isReadOnly && <th className="w-10 py-2.5 pl-3" />}
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((row, idx) => (
                        <tr
                          key={idx}
                          className="border-b border-border/70 transition hover:bg-muted/40"
                        >
                          <td className="py-3 pr-3">
                            <select
                              value={row.projectId}
                              onChange={(e) =>
                                handleUpdateRow(idx, "projectId", e.target.value)
                              }
                              disabled={isReadOnly}
                              className={cellInput}
                            >
                              {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <div className="relative">
                              <input
                                type="number"
                                min="1"
                                max="100"
                                value={row.allocationPercentage}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    idx,
                                    "allocationPercentage",
                                    Number(e.target.value)
                                  )
                                }
                                disabled={isReadOnly}
                                aria-label="Allocation percentage"
                                className={`${cellInput} pr-7 tabular-nums`}
                              />
                              <Percent className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={row.reportingManagerId}
                              onChange={(e) =>
                                handleUpdateRow(
                                  idx,
                                  "reportingManagerId",
                                  e.target.value
                                )
                              }
                              disabled={isReadOnly}
                              className={cellInput}
                            >
                              {managers.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.displayName}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="date"
                              value={row.startDate}
                              onChange={(e) =>
                                handleUpdateRow(idx, "startDate", e.target.value)
                              }
                              disabled={isReadOnly}
                              aria-label="Start date"
                              className={cellInput}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="date"
                              value={row.endDate}
                              onChange={(e) =>
                                handleUpdateRow(idx, "endDate", e.target.value)
                              }
                              disabled={isReadOnly}
                              aria-label="End date"
                              className={cellInput}
                            />
                          </td>
                          {!isReadOnly && (
                            <td className="py-3 pl-3">
                              <button
                                onClick={() => handleRemoveRow(idx)}
                                aria-label="Remove allocation"
                                className="cursor-pointer rounded p-1.5 text-destructive transition hover:bg-destructive/10"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Bench summary */}
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-4 text-xs">
              <div>
                <span className="font-bold text-foreground">
                  Bench Auto-Allocation
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Any unallocated percentage is automatically assigned to bench
                  support.
                </p>
              </div>
              <span className="text-lg font-extrabold tabular-nums text-primary">
                {benchPercentage > 0 ? benchPercentage : 0}%
              </span>
            </div>

            {/* Form actions */}
            {!isReadOnly && (
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button
                  onClick={handleSave}
                  disabled={isPending || totalPercentage > 100}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                  Save Allocations
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
