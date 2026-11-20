"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Edit2, Loader2, Plus, Power, Scale, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  BILLING_BEHAVIOR_SHORT_LABELS,
  type EnrichedBillingModel,
} from "@/lib/billing-models/rules";
import { upsertBillingModel } from "@/actions/billing-models";
import { billingModelBadgeClass } from "@/components/billingModelStyles";
import BillingModelFormDialog from "./BillingModelFormDialog";

interface BillingModelsClientProps {
  models: EnrichedBillingModel[];
}

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

function matches(model: EnrichedBillingModel, query: string, status: StatusFilter): boolean {
  if (status === "ACTIVE" && !model.isActive) return false;
  if (status === "INACTIVE" && model.isActive) return false;
  const needle = query.trim().toLowerCase();
  return !needle || `${model.code} ${model.name} ${model.description ?? ""}`.toLowerCase().includes(needle);
}

export default function BillingModelsClient({ models }: BillingModelsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedBillingModel | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const visible = useMemo(() => models.filter((model) => matches(model, query, status)), [models, query, status]);
  const nextSortOrder = useMemo(
    () => models.reduce((max, model) => Math.max(max, model.sortOrder), 0) + 10,
    [models]
  );

  const openDialog = (model: EnrichedBillingModel | null) => {
    setEditing(model);
    setErrorMsg("");
    setSuccessMsg("");
    setDialogOpen(true);
  };

  const handleSaved = (message: string) => {
    setDialogOpen(false);
    setSuccessMsg(message);
    router.refresh();
  };

  const toggleActive = (model: EnrichedBillingModel) => {
    setErrorMsg("");
    setSuccessMsg("");
    setTogglingId(model.id);
    startTransition(async () => {
      const result = await upsertBillingModel({
        id: model.id,
        code: model.code,
        name: model.name,
        description: model.description ?? "",
        behavior: model.behavior,
        sortOrder: model.sortOrder,
        isActive: !model.isActive,
      });
      setTogglingId(null);
      if (!result.success) {
        setErrorMsg(result.error);
        return;
      }
      setSuccessMsg(`Billing model "${model.name}" ${model.isActive ? "deactivated" : "reactivated"}.`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {successMsg && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4 shrink-0" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg("")} aria-label="Dismiss message" className="rounded p-1 hover:bg-emerald-500/10">
            <X className="size-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search billing models..."
              aria-label="Search billing models"
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
            aria-label="Filter by status"
            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <Button type="button" size="sm" onClick={() => openDialog(null)}>
          <Plus className="mr-1 size-3.5" />
          New billing model
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
        <table className="w-full min-w-[720px] text-left text-xs">
          <caption className="sr-only">Contractual billing models</caption>
          <thead className="border-b border-border bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Billing model</th>
              <th scope="col" className="px-4 py-3 font-semibold">Behavior</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Clients</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Projects</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  <Scale className="mx-auto mb-2 size-5" />
                  {models.length === 0 ? "No billing models yet. Create the first one." : "No billing models match your filters."}
                </td>
              </tr>
            ) : (
              visible.map((model) => (
                <tr key={model.id} className={model.isActive ? undefined : "opacity-60"}>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-foreground">{model.name}</span>
                    <span className="block font-mono text-[10px] text-muted-foreground">{model.code}</span>
                    {model.description && (
                      <span className="mt-0.5 block max-w-sm truncate text-muted-foreground" title={model.description}>
                        {model.description}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${billingModelBadgeClass(model.behavior)}`}>
                      {BILLING_BEHAVIOR_SHORT_LABELS[model.behavior]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{model.clientCount}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{model.projectCount}</td>
                  <td className="px-4 py-3">{model.isActive ? "Active" : "Inactive"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Button type="button" variant="outline" size="sm" onClick={() => openDialog(model)} aria-label={`Edit ${model.name}`}>
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleActive(model)}
                        disabled={isPending}
                        aria-label={`${model.isActive ? "Deactivate" : "Reactivate"} ${model.name}`}
                      >
                        {togglingId === model.id ? <Loader2 className="size-3.5 animate-spin" /> : <Power className="size-3.5" />}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {dialogOpen && (
        <BillingModelFormDialog
          key={editing?.id ?? "new"}
          open={dialogOpen}
          model={editing}
          nextSortOrder={nextSortOrder}
          onOpenChange={setDialogOpen}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
