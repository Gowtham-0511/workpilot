"use client";

import React, { useState, useTransition } from "react";
import { releaseEmployee } from "../actions/tmg";
import {
  FolderKanban,
  UserMinus,
  Loader2,
  AlertCircle,
  ArrowRightLeft,
} from "lucide-react";

interface ProjectAllocationsClientProps {
  initialProjects: any[];
  isReadOnly: boolean;
}

export default function ProjectAllocationsClient({
  initialProjects,
  isReadOnly,
}: ProjectAllocationsClientProps) {
  const [projects, setProjects] = useState(initialProjects);
  const [isPending, startTransition] = useTransition();

  const [confirmReleaseId, setConfirmReleaseId] = useState<string | null>(null);
  const [selectedAllocName, setSelectedAllocName] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleRelease = (allocId: string, employeeName: string) => {
    if (isReadOnly) return;
    setConfirmReleaseId(allocId);
    setSelectedAllocName(employeeName);
    setErrorMsg("");
  };

  const onConfirmRelease = () => {
    if (!confirmReleaseId) return;

    startTransition(async () => {
      const res = await releaseEmployee(confirmReleaseId);
      if (res.success) {
        setProjects((prev) =>
          prev.map((proj) => ({
            ...proj,
            allocations: proj.allocations.filter(
              (a: any) => a.id !== confirmReleaseId
            ),
          }))
        );
        setConfirmReleaseId(null);
        setSuccessMsg(`${selectedAllocName} released to the bench.`);
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        setErrorMsg(res.error || "Failed to release employee.");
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

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
          <FolderKanban className="size-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            No active projects
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            There are no active projects configured yet.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              {/* Project Title bar */}
              <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {proj.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    DM:{" "}
                    <span className="font-semibold text-foreground">
                      {proj.deliveryManager?.displayName || "N/A"}
                    </span>{" "}
                    · Code: {proj.projectCode}
                  </p>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Team Size
                  </span>
                  <span className="mt-0.5 block text-sm font-extrabold text-foreground tabular-nums">
                    {proj.allocations.length}{" "}
                    {proj.allocations.length === 1 ? "Member" : "Members"}
                  </span>
                </div>
              </div>

              {/* Allocations list */}
              {proj.allocations.length === 0 ? (
                <div className="mt-4 py-8 text-center text-xs italic text-muted-foreground">
                  No resources allocated to this project.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pr-3 font-bold">Employee</th>
                        <th className="px-3 py-2.5 font-bold">Designation</th>
                        <th className="px-3 py-2.5 font-bold">Allocation</th>
                        <th className="px-3 py-2.5 font-bold">Start</th>
                        <th className="px-3 py-2.5 font-bold">End</th>
                        {!isReadOnly && (
                          <th className="w-10 py-2.5 pl-3 font-bold">Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {proj.allocations.map((alloc: any) => (
                        <tr
                          key={alloc.id}
                          className="border-b border-border/70 transition hover:bg-muted/40"
                        >
                          <td className="py-3 pr-3 font-semibold text-foreground">
                            {alloc.employee?.displayName || "N/A"}
                          </td>
                          <td className="px-3 py-3 text-muted-foreground">
                            {alloc.employee?.designation?.name || "Employee"}
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-muted px-2 py-0.5 font-medium text-foreground tabular-nums">
                              {Number(alloc.allocationPercentage)}%
                            </span>
                          </td>
                          <td className="px-3 py-3 text-muted-foreground tabular-nums">
                            {alloc.startDate
                              ? new Date(alloc.startDate).toLocaleDateString()
                              : "N/A"}
                          </td>
                          <td className="px-3 py-3 text-muted-foreground tabular-nums">
                            {alloc.endDate
                              ? new Date(alloc.endDate).toLocaleDateString()
                              : "Active"}
                          </td>
                          {!isReadOnly && (
                            <td className="py-3 pl-3">
                              <button
                                onClick={() =>
                                  handleRelease(
                                    alloc.id,
                                    alloc.employee?.displayName || "Employee"
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-destructive/20 bg-destructive/10 px-2 py-1 text-[10px] font-semibold text-destructive transition hover:bg-destructive/20"
                              >
                                <UserMinus className="size-3" />
                                Release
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
          ))}
        </div>
      )}

      {/* Confirm Release Modal */}
      {confirmReleaseId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setConfirmReleaseId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm release"
            onClick={(e) => e.stopPropagation()}
            className="wp-rise w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl"
          >
            <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10 text-destructive">
              <ArrowRightLeft className="size-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">
              Confirm Release
            </h3>
            <p className="mt-2 text-xs text-muted-foreground">
              Release{" "}
              <strong className="text-foreground">{selectedAllocName}</strong>{" "}
              from this project?
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground/80">
              They move to the bench at 100% capacity, reporting to TMG.
            </p>

            <div className="mt-6 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReleaseId(null)}
                className="cursor-pointer rounded-lg border border-border px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                onClick={onConfirmRelease}
                disabled={isPending}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-destructive px-4 py-2 text-xs font-semibold text-white transition hover:bg-destructive/90 disabled:opacity-60"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                Confirm Release
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
