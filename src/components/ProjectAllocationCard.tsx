"use client";

import React, { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignProjectDeliveryManager,
  addProjectMember,
  setMemberAllocation,
  removeProjectMember,
  type FinanceProjectRow,
} from "../actions/finance-project-allocations";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Trash2,
  UserPlus,
  Info,
} from "lucide-react";

interface User {
  id: string;
  displayName: string;
}

interface ProjectRole {
  id: string;
  name: string;
}

interface Props {
  project: FinanceProjectRow;
  users: User[];
  projectRoles: ProjectRole[];
}

interface Msg {
  type: "success" | "error";
  text: string;
}

const EMPTY_ADD = {
  userId: "",
  projectRoleId: "",
  startDate: "",
  allocationPercentage: 100,
};

export default function ProjectAllocationCard({
  project,
  users,
  projectRoles,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [addForm, setAddForm] = useState(EMPTY_ADD);
  const [pctEdits, setPctEdits] = useState<Record<string, number>>({});

  const [dmId, setDmId] = useState<string>(project.deliveryManagerId ?? "");

  useEffect(() => {
    // Resync local state when the server prop updates after router.refresh()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDmId(project.deliveryManagerId ?? "");
  }, [project.deliveryManagerId]);

  const hasDm = dmId !== "";

  function run(key: string, fn: () => Promise<{ success: boolean; error?: string }>) {
    setMsg(null);
    setPendingKey(key);
    startTransition(async () => {
      const res = await fn();
      if (res.success) {
        router.refresh();
      } else {
        setMsg({ type: "error", text: res.error ?? "An error occurred." });
      }
      setPendingKey(null);
    });
  }

  function handleAssignDm(deliveryManagerId: string) {
    run("dm", async () => {
      const res = await assignProjectDeliveryManager({
        projectId: project.id,
        deliveryManagerId,
      });
      if (res.success) {
        setMsg({
          type: "success",
          text: "Delivery Manager assigned successfully.",
        });
      }
      return res;
    });
  }

  function handleSetAllocation(allocationId: string) {
    const pct = pctEdits[allocationId];
    if (pct === undefined) return;
    run(`pct-${allocationId}`, async () => {
      const res = await setMemberAllocation({
        allocationId,
        allocationPercentage: pct,
      });
      if (res.success) {
        setMsg({ type: "success", text: "Allocation updated." });
        setPctEdits((prev) => {
          const next = { ...prev };
          delete next[allocationId];
          return next;
        });
      }
      return res;
    });
  }

  function handleRemoveMember(allocationId: string, name: string) {
    run(`rm-${allocationId}`, async () => {
      const res = await removeProjectMember({ allocationId });
      if (res.success) {
        setMsg({ type: "success", text: `${name} removed from project.` });
      }
      return res;
    });
  }

  function handleAddMember() {
    run("add", async () => {
      const res = await addProjectMember({
        projectId: project.id,
        userId: addForm.userId,
        projectRoleId: addForm.projectRoleId,
        startDate: addForm.startDate,
        allocationPercentage: addForm.allocationPercentage,
      });
      if (res.success) {
        setMsg({ type: "success", text: "Member added successfully." });
        setAddForm(EMPTY_ADD);
      }
      return res;
    });
  }

  const addFormValid =
    addForm.userId !== "" &&
    addForm.projectRoleId !== "" &&
    addForm.startDate !== "" &&
    addForm.allocationPercentage > 0 &&
    addForm.allocationPercentage <= 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {/* Card header */}
      <div className="border-b border-border bg-muted/30 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-clock text-[0.6rem] font-medium uppercase tracking-[0.15em] text-muted-foreground">
              {project.projectCode}
            </p>
            <h3 className="mt-0.5 text-sm font-bold text-foreground">
              {project.name}
            </h3>
            <p className="text-xs text-muted-foreground">{project.clientName}</p>
          </div>
          <span className="font-clock text-xs font-semibold tabular-nums text-muted-foreground">
            {project.totalAllocated}% allocated
          </span>
        </div>

        {/* Delivery Manager select */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label
            htmlFor={`dm-${project.id}`}
            className="text-xs font-semibold text-foreground"
          >
            Delivery Manager
          </label>
          {pendingKey === "dm" ? (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          ) : null}
          <select
            id={`dm-${project.id}`}
            value={dmId}
            disabled={isPending}
            onChange={(e) => {
              setDmId(e.target.value);
              if (e.target.value) handleAssignDm(e.target.value);
            }}
            className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
          >
            <option value="">— Unassigned —</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.displayName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Message banner */}
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 border-b px-5 py-3 text-xs ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* No-DM guard */}
      {!hasDm && (
        <div className="flex items-center gap-2 border-b border-border bg-amber-500/10 px-5 py-3 text-xs text-amber-700 dark:text-amber-300">
          <Info className="size-4 shrink-0" />
          <span>Assign a Delivery Manager first.</span>
        </div>
      )}

      {/* Member list */}
      <div className="px-5 py-4">
        {project.members.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted-foreground">
            No team members yet.
          </p>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="pb-2 text-left">Name</th>
                <th className="pb-2 text-left">Role</th>
                <th className="pb-2 text-right">Allocation %</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {project.members.map((m) => {
                const currentPct =
                  pctEdits[m.allocationId ?? ""] ?? m.allocationPercentage;
                const hasEdit =
                  m.allocationId !== null &&
                  pctEdits[m.allocationId] !== undefined;
                const busyPct =
                  isPending && pendingKey === `pct-${m.allocationId}`;
                const busyRm =
                  isPending && pendingKey === `rm-${m.allocationId}`;

                return (
                  <tr key={m.memberId} className="transition hover:bg-muted/30">
                    <td className="py-2 pr-4 font-medium text-foreground">
                      {m.name}
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground">
                      {m.roleName}
                    </td>
                    <td className="py-2 pr-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          step={1}
                          value={currentPct}
                          disabled={!hasDm || isPending || m.allocationId === null}
                          onChange={(e) => {
                            const aid = m.allocationId;
                            if (!aid) return;
                            setPctEdits((prev) => ({
                              ...prev,
                              [aid]: Number(e.target.value),
                            }));
                          }}
                          onBlur={() => {
                            if (hasEdit && m.allocationId !== null) {
                              handleSetAllocation(m.allocationId);
                            }
                          }}
                          className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                        />
                        <span className="text-muted-foreground">%</span>
                        {busyPct && (
                          <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                        )}
                      </div>
                    </td>
                    <td className="py-2 text-right">
                      {m.allocationId !== null && (
                        <button
                          onClick={() =>
                            handleRemoveMember(m.allocationId!, m.name)
                          }
                          disabled={!hasDm || isPending}
                          title="Remove member"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-[10px] font-semibold text-destructive transition hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {busyRm ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Trash2 className="size-3" />
                          )}
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Add member row */}
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Add Member
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">
                Employee
              </label>
              <select
                value={addForm.userId}
                disabled={!hasDm || isPending}
                onChange={(e) =>
                  setAddForm((f) => ({ ...f, userId: e.target.value }))
                }
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
              >
                <option value="">Select employee</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">Role</label>
              <select
                value={addForm.projectRoleId}
                disabled={!hasDm || isPending}
                onChange={(e) =>
                  setAddForm((f) => ({ ...f, projectRoleId: e.target.value }))
                }
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
              >
                <option value="">Select role</option>
                {projectRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">
                Start Date
              </label>
              <input
                type="date"
                value={addForm.startDate}
                disabled={!hasDm || isPending}
                onChange={(e) =>
                  setAddForm((f) => ({ ...f, startDate: e.target.value }))
                }
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-muted-foreground">
                Allocation %
              </label>
              <input
                type="number"
                min={1}
                max={100}
                step={1}
                value={addForm.allocationPercentage}
                disabled={!hasDm || isPending}
                onChange={(e) =>
                  setAddForm((f) => ({
                    ...f,
                    allocationPercentage: Number(e.target.value),
                  }))
                }
                className="w-20 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
              />
            </div>

            <button
              onClick={handleAddMember}
              disabled={!hasDm || isPending || !addFormValid}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending && pendingKey === "add" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              Add Member
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
