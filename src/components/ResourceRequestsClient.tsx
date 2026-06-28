"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { approveResourceRequest, createResourceRequest } from "../actions/tmg";
import {
  ClipboardList,
  Plus,
  Check,
  Loader2,
  AlertCircle,
  UserCheck,
} from "lucide-react";

interface ResourceRequestsClientProps {
  initialRequests: any[];
  projects: any[];
  designations: any[];
  currentUser: any;
  isReadOnly: boolean;
  isDM: boolean;
}

const PRIORITY_BADGE: Record<string, string> = {
  HIGH: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  MEDIUM: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  LOW: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
};

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  PENDING: "bg-muted text-muted-foreground ring-border",
  REJECTED: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
};

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";

export default function ResourceRequestsClient({
  initialRequests,
  projects,
  designations,
  currentUser,
  isReadOnly,
}: ResourceRequestsClientProps) {
  const [requests, setRequests] = useState(initialRequests);
  const [isPending, startTransition] = useTransition();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [form, setForm] = useState({
    projectId: projects[0]?.id || "",
    designationId: designations[0]?.id || "",
    quantity: 1,
    experienceYears: 3,
    priority: "HIGH" as "HIGH" | "MEDIUM" | "LOW",
  });

  const filteredRequests = requests.filter((r) => {
    if (statusFilter === "ALL") return true;
    return r.status === statusFilter;
  });

  const handleApprove = (reqId: string) => {
    if (isReadOnly) return;
    startTransition(async () => {
      const res = await approveResourceRequest(reqId);
      if (res.success) {
        setRequests((prev) =>
          prev.map((r) => (r.id === reqId ? { ...r, status: "APPROVED" } : r))
        );
        setSuccessMsg("Request approved.");
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Failed to approve request.");
      }
    });
  };

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    startTransition(async () => {
      const res = await createResourceRequest({
        ...form,
        requestedById: currentUser.id,
      });

      if (res.success && res.data) {
        const projectObj = projects.find((p) => p.id === form.projectId);
        const designationObj = designations.find(
          (d) => d.id === form.designationId
        );

        const newReq = {
          ...res.data,
          project: projectObj,
          designation: designationObj,
          requestedBy: currentUser,
        };

        setRequests((prev) => [newReq, ...prev]);
        setIsModalOpen(false);
        setSuccessMsg("Resource request submitted.");
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Failed to submit request.");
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
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Header controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["ALL", "PENDING", "APPROVED", "REJECTED"].map((sf) => (
            <button
              key={sf}
              onClick={() => setStatusFilter(sf)}
              aria-pressed={statusFilter === sf}
              className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                statusFilter === sf
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {sf}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setIsModalOpen(true);
            setErrorMsg("");
          }}
          className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 sm:ml-0"
        >
          <Plus className="size-4" />
          New Request
        </button>
      </div>

      {/* Requests list */}
      {filteredRequests.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
          <ClipboardList className="size-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            No resource requests
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Nothing matches this status filter yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredRequests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/30 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold leading-tight text-foreground">
                      {req.project?.name || "Unnamed Project"}
                    </h3>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      Raised by{" "}
                      {req.requestedBy?.displayName || "Delivery Manager"}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge styles={PRIORITY_BADGE[req.priority]}>
                      {req.priority}
                    </Badge>
                    <Badge styles={STATUS_BADGE[req.status]}>
                      {req.status}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Stat label="Role" value={req.designation?.name || "N/A"} />
                  <Stat label="Quantity" value={String(req.quantity)} />
                  <Stat
                    label="Min Exp."
                    value={`${req.experienceYears}+ yrs`}
                  />
                </div>
              </div>

              {/* Action buttons */}
              {req.status === "PENDING" && !isReadOnly && (
                <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
                  <button
                    onClick={() => handleApprove(req.id)}
                    disabled={isPending}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600/90 disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-500/90"
                  >
                    {isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5" />
                    )}
                    Approve
                  </button>
                  <Link href="/dashboard/tmg/allocation">
                    <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted">
                      <UserCheck className="size-3.5" />
                      Assign
                    </span>
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Request Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create resource request"
            onClick={(e) => e.stopPropagation()}
            className="wp-rise w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-foreground">
              Create Resource Request
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Submit resource requirements to TMG.
            </p>
            <form
              onSubmit={handleCreateRequest}
              className="mt-4 space-y-4 text-xs"
            >
              <Field label="Project">
                <select
                  value={form.projectId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, projectId: e.target.value }))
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

              <Field label="Designation Needed">
                <select
                  value={form.designationId}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      designationId: e.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {designations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Quantity">
                  <input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        quantity: Number(e.target.value),
                      }))
                    }
                    className={`${inputClass} tabular-nums`}
                  />
                </Field>
                <Field label="Min Experience (yrs)">
                  <input
                    type="number"
                    min="0"
                    value={form.experienceYears}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        experienceYears: Number(e.target.value),
                      }))
                    }
                    className={`${inputClass} tabular-nums`}
                  />
                </Field>
              </div>

              <Field label="Priority">
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: e.target.value as "HIGH" | "MEDIUM" | "LOW",
                    }))
                  }
                  className={inputClass}
                >
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </Field>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="cursor-pointer rounded-lg border border-border px-4 py-2 font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Presentational helpers ---------- */

function Badge({
  styles,
  children,
}: {
  styles?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ring-inset ${
        styles ?? STATUS_BADGE.PENDING
      }`}
    >
      {children}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
      <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="mt-0.5 block truncate text-sm font-bold text-foreground">
        {value}
      </span>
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
