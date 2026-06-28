"use client";

import React, { useState, useTransition } from "react";
import { updateBenchStatus, upsertEmployeeAllocations } from "../actions/tmg";
import {
  Search,
  BookOpen,
  CheckCircle2,
  Loader2,
  Layers,
  Percent,
  UserCheck2,
  Users,
} from "lucide-react";

interface BenchManagementClientProps {
  initialEmployees: any[];
  projects: any[];
  managers: any[];
  isReadOnly: boolean;
}

const BENCH_STATUS_BADGE: Record<string, string> = {
  AVAILABLE:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  TRAINING:
    "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  CERTIFICATION:
    "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
};

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

export default function BenchManagementClient({
  initialEmployees,
  projects,
  managers,
  isReadOnly,
}: BenchManagementClientProps) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  // Modals state
  const [activeModal, setActiveModal] = useState<
    "assign" | "skills" | "training" | null
  >(null);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Assign Form
  const [assignForm, setAssignForm] = useState({
    projectId: "",
    allocationPercentage: 100,
    reportingManagerId: "",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
  });

  // Training Form
  const [trainingForm, setTrainingForm] = useState({
    status: "TRAINING",
    remarks: "",
  });

  // Skills Form
  const [skillsText, setSkillsText] = useState("");

  // Filter
  const filteredEmployees = employees.filter((emp) => {
    const fullName =
      `${emp.firstName} ${emp.lastName} ${emp.displayName}`.toLowerCase();
    const designationName = emp.designation?.name.toLowerCase() || "";
    const skills = emp.skills?.toLowerCase() || "";

    const matchesSearch =
      fullName.includes(searchTerm.toLowerCase()) ||
      designationName.includes(searchTerm.toLowerCase()) ||
      skills.includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "AVAILABLE" && emp.benchStatus === "AVAILABLE") ||
      (statusFilter === "TRAINING" && emp.benchStatus === "TRAINING") ||
      (statusFilter === "CERTIFICATION" && emp.benchStatus === "CERTIFICATION");

    return matchesSearch && matchesStatus;
  });

  // Calculate days on bench
  const getDaysOnBench = (benchStartDate: string | null) => {
    if (!benchStartDate) return "0 Days";
    const start = new Date(benchStartDate);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return `${diffDays} Day${diffDays > 1 ? "s" : ""}`;
  };

  const handleOpenAssign = (user: any) => {
    setSelectedUser(user);
    const defaultManager = managers.length > 0 ? managers[0].id : "";
    const defaultProject = projects.length > 0 ? projects[0].id : "";
    setAssignForm({
      projectId: defaultProject,
      allocationPercentage: 100 - Number(user.totalAllocatedPercentage),
      reportingManagerId: defaultManager,
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
    });
    setErrorMsg("");
    setActiveModal("assign");
  };

  const handleOpenTraining = (user: any) => {
    setSelectedUser(user);
    setTrainingForm({
      status:
        user.benchStatus === "CERTIFICATION" ? "CERTIFICATION" : "TRAINING",
      remarks: user.skills || "",
    });
    setErrorMsg("");
    setActiveModal("training");
  };

  const handleOpenSkills = (user: any) => {
    setSelectedUser(user);
    setSkillsText(user.skills || "");
    setErrorMsg("");
    setActiveModal("skills");
  };

  const handleMarkAvailable = (user: any) => {
    if (isReadOnly) return;
    startTransition(async () => {
      const res = await updateBenchStatus(
        user.id,
        "AVAILABLE",
        user.skills,
        new Date().toISOString()
      );
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.id === user.id
              ? {
                  ...e,
                  benchStatus: "AVAILABLE",
                  benchStartDate: new Date().toISOString(),
                }
              : e
          )
        );
        setSuccessMsg(`${user.displayName} is now marked Available.`);
        setTimeout(() => setSuccessMsg(""), 3000);
      }
    });
  };

  const onSubmitAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    if (!assignForm.projectId || !assignForm.reportingManagerId) {
      setErrorMsg("Select a project and a reporting manager to continue.");
      return;
    }

    startTransition(async () => {
      const res = await upsertEmployeeAllocations(selectedUser.id, [
        {
          projectId: assignForm.projectId,
          allocationPercentage: Number(assignForm.allocationPercentage),
          reportingManagerId: assignForm.reportingManagerId,
          startDate: assignForm.startDate,
          endDate: assignForm.endDate || null,
        },
      ]);

      if (res.success) {
        setEmployees((prev) =>
          prev.filter(
            (e) =>
              e.id !== selectedUser.id ||
              100 -
                Number(e.totalAllocatedPercentage) -
                Number(assignForm.allocationPercentage) >
                0
          )
        );
        setActiveModal(null);
        setSuccessMsg(`${selectedUser.displayName} allocated to project.`);
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Something went wrong. Try again.");
      }
    });
  };

  const onSubmitTraining = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    startTransition(async () => {
      const res = await updateBenchStatus(
        selectedUser.id,
        trainingForm.status,
        selectedUser.skills,
        selectedUser.benchStartDate
      );
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.id === selectedUser.id
              ? { ...e, benchStatus: trainingForm.status }
              : e
          )
        );
        setActiveModal(null);
        setSuccessMsg(`Training track updated for ${selectedUser.displayName}.`);
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Something went wrong. Try again.");
      }
    });
  };

  const onSubmitSkills = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    startTransition(async () => {
      const res = await updateBenchStatus(
        selectedUser.id,
        selectedUser.benchStatus || "AVAILABLE",
        skillsText,
        selectedUser.benchStartDate
      );
      if (res.success) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.id === selectedUser.id ? { ...e, skills: skillsText } : e
          )
        );
        setActiveModal(null);
        setSuccessMsg(`Skills updated for ${selectedUser.displayName}.`);
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Something went wrong. Try again.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          {successMsg}
        </div>
      )}

      {/* Filters and Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, designation, or skill..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search bench employees"
            className="w-full rounded-xl border border-input bg-background py-2.5 pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {["ALL", "AVAILABLE", "TRAINING", "CERTIFICATION"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              aria-pressed={statusFilter === st}
              className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                statusFilter === st
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Grid List */}
      {filteredEmployees.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
          <Users className="mx-auto size-7 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium text-muted-foreground">
            No bench employees match these filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredEmployees.map((emp) => (
            <div
              key={emp.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/30 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold leading-tight text-foreground">
                      {emp.displayName}
                    </h3>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {emp.designation?.name || "Employee"} ·{" "}
                      {emp.department?.name || "Delivery"}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ring-inset ${
                      BENCH_STATUS_BADGE[emp.benchStatus] ??
                      BENCH_STATUS_BADGE.AVAILABLE
                    }`}
                  >
                    {emp.benchStatus || "AVAILABLE"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                    <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
                      Bench Duration
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {getDaysOnBench(emp.benchStartDate)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                    <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
                      Available
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {100 - Number(emp.totalAllocatedPercentage)}%
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
                    Skills &amp; Certs
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {emp.skills ? (
                      emp.skills.split(",").map((s: string, idx: number) => (
                        <span
                          key={idx}
                          className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                        >
                          {s.trim()}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] italic text-muted-foreground/70">
                        No skills listed.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 grid grid-cols-2 gap-2 border-t border-border pt-4">
                <button
                  onClick={() => handleOpenAssign(emp)}
                  disabled={isReadOnly}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <UserCheck2 className="size-3.5" />
                  Assign
                </button>
                <button
                  onClick={() => handleOpenSkills(emp)}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
                >
                  <Layers className="size-3.5" />
                  Skills
                </button>
                <button
                  onClick={() => handleOpenTraining(emp)}
                  disabled={isReadOnly}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <BookOpen className="size-3.5" />
                  Training
                </button>
                <button
                  onClick={() => handleMarkAvailable(emp)}
                  disabled={isReadOnly || emp.benchStatus === "AVAILABLE"}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="size-3.5" />
                  Mark Avail.
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assign Modal */}
      {activeModal === "assign" && selectedUser && (
        <Modal
          title={`Assign ${selectedUser.displayName}`}
          subtitle="Set project, manager, percentage, and dates."
          onClose={() => setActiveModal(null)}
        >
          {errorMsg && <FormError message={errorMsg} />}
          <form onSubmit={onSubmitAssign} className="mt-4 space-y-4 text-xs">
            <Field label="Project">
              <select
                value={assignForm.projectId}
                onChange={(e) =>
                  setAssignForm((prev) => ({
                    ...prev,
                    projectId: e.target.value,
                  }))
                }
                className={inputClass}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Allocation Percentage">
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  max={100 - Number(selectedUser.totalAllocatedPercentage)}
                  value={assignForm.allocationPercentage}
                  onChange={(e) =>
                    setAssignForm((prev) => ({
                      ...prev,
                      allocationPercentage: Number(e.target.value),
                    }))
                  }
                  className={`${inputClass} pr-9 tabular-nums`}
                />
                <Percent className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
              <span className="mt-1 block text-[11px] text-muted-foreground">
                Max available:{" "}
                {100 - Number(selectedUser.totalAllocatedPercentage)}%
              </span>
            </Field>

            <Field label="Reporting Manager">
              <select
                value={assignForm.reportingManagerId}
                onChange={(e) =>
                  setAssignForm((prev) => ({
                    ...prev,
                    reportingManagerId: e.target.value,
                  }))
                }
                className={inputClass}
              >
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Start Date">
                <input
                  type="date"
                  value={assignForm.startDate}
                  onChange={(e) =>
                    setAssignForm((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label="End Date (optional)">
                <input
                  type="date"
                  value={assignForm.endDate}
                  onChange={(e) =>
                    setAssignForm((prev) => ({
                      ...prev,
                      endDate: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            <ModalActions
              onCancel={() => setActiveModal(null)}
              submitLabel="Save allocation"
              isPending={isPending}
            />
          </form>
        </Modal>
      )}

      {/* Skills Modal */}
      {activeModal === "skills" && selectedUser && (
        <Modal
          title="Skills Profile"
          subtitle={`${selectedUser.displayName}'s skills (comma separated).`}
          onClose={() => setActiveModal(null)}
        >
          {errorMsg && <FormError message={errorMsg} />}
          <form onSubmit={onSubmitSkills} className="mt-4 space-y-4 text-xs">
            <textarea
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="e.g. Data Engineering, Snowflake, Azure, Python"
              rows={4}
              disabled={isReadOnly}
              className={inputClass}
            />
            <ModalActions
              onCancel={() => setActiveModal(null)}
              cancelLabel="Close"
              submitLabel={isReadOnly ? undefined : "Save skills"}
              isPending={isPending}
            />
          </form>
        </Modal>
      )}

      {/* Training Modal */}
      {activeModal === "training" && selectedUser && (
        <Modal
          title="Training Track"
          subtitle={`Configure status track for ${selectedUser.displayName}.`}
          onClose={() => setActiveModal(null)}
        >
          {errorMsg && <FormError message={errorMsg} />}
          <form onSubmit={onSubmitTraining} className="mt-4 space-y-4 text-xs">
            <Field label="Bench Status Track">
              <select
                value={trainingForm.status}
                onChange={(e) =>
                  setTrainingForm((prev) => ({
                    ...prev,
                    status: e.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="TRAINING">Training</option>
                <option value="CERTIFICATION">Certification</option>
              </select>
            </Field>
            <ModalActions
              onCancel={() => setActiveModal(null)}
              submitLabel="Set track"
              isPending={isPending}
            />
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ---------- Shared presentational helpers ---------- */

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="wp-rise w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
      >
        <h3 className="text-lg font-bold text-foreground">{title}</h3>
        {subtitle && (
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        )}
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block font-semibold text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="mt-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      {message}
    </p>
  );
}

function ModalActions({
  onCancel,
  cancelLabel = "Cancel",
  submitLabel,
  isPending,
}: {
  onCancel: () => void;
  cancelLabel?: string;
  submitLabel?: string;
  isPending: boolean;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <button
        type="button"
        onClick={onCancel}
        className="cursor-pointer rounded-lg border border-border px-4 py-2 font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        {cancelLabel}
      </button>
      {submitLabel && (
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
        >
          {isPending && <Loader2 className="size-3.5 animate-spin" />}
          {submitLabel}
        </button>
      )}
    </div>
  );
}
