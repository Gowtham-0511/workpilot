"use client";

import React, { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Scale } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BILLING_BEHAVIORS,
  BILLING_BEHAVIOR_LABELS,
  billingModelSchema,
  type BillingModelInput,
  type EnrichedBillingModel,
} from "@/lib/billing-models/rules";
import { upsertBillingModel } from "@/actions/billing-models";

/** Mount with a `key` per model so the form starts from that model's values. */
interface BillingModelFormDialogProps {
  open: boolean;
  /** Model being edited, or null to create a new one. */
  model: EnrichedBillingModel | null;
  nextSortOrder: number;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}

const SELECT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] font-medium text-destructive">{message}</p>;
}

function toFormValues(model: EnrichedBillingModel | null, nextSortOrder: number): BillingModelInput {
  if (!model) {
    return { code: "", name: "", description: "", behavior: "HOURLY", sortOrder: nextSortOrder, isActive: true };
  }
  return {
    id: model.id,
    code: model.code,
    name: model.name,
    description: model.description ?? "",
    behavior: model.behavior,
    sortOrder: model.sortOrder,
    isActive: model.isActive,
  };
}

export default function BillingModelFormDialog({
  open,
  model,
  nextSortOrder,
  onOpenChange,
  onSaved,
}: BillingModelFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState("");
  const form = useForm<BillingModelInput>({
    resolver: zodResolver(billingModelSchema),
    defaultValues: toFormValues(model, nextSortOrder),
  });
  const { errors } = form.formState;
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const usageCount = model ? model.clientCount + model.projectCount : 0;
  const behaviorLocked = usageCount > 0;

  const onSubmit = form.handleSubmit((values) => {
    setServerError("");
    startTransition(async () => {
      const result = await upsertBillingModel(values);
      if (!result.success) {
        setServerError(result.error);
        return;
      }
      onSaved(model ? `Billing model "${values.name}" updated.` : `Billing model "${values.name}" created.`);
    });
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
        <DialogHeader className="text-left space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Scale className="size-4" />
            </div>
            <DialogTitle className="font-display text-lg font-semibold tracking-tight">
              {model ? "Edit Billing Model" : "New Billing Model"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            Billing models appear in the Contractual Billing Mode list on clients and projects. The
            billing behavior decides how approved work is invoiced.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="billing-model-code" className="text-xs font-medium">
                Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="billing-model-code"
                {...form.register("code")}
                placeholder="e.g. RETAINER"
                maxLength={50}
                className="h-9 text-xs font-mono uppercase"
                readOnly={!!model}
                disabled={isPending}
                aria-invalid={!!errors.code}
                aria-describedby="billing-model-code-hint"
              />
              <p id="billing-model-code-hint" className="text-[10px] text-muted-foreground">
                {model ? "Codes are permanent once created." : "Letters, numbers and underscores."}
              </p>
              <FieldError message={errors.code?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="billing-model-name" className="text-xs font-medium">
                Display name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="billing-model-name"
                {...form.register("name")}
                placeholder="e.g. Monthly Retainer"
                maxLength={100}
                className="h-9 text-xs"
                disabled={isPending}
                aria-invalid={!!errors.name}
              />
              <FieldError message={errors.name?.message} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="billing-model-behavior" className="text-xs font-medium">
              Billing behavior <span className="text-destructive">*</span>
            </Label>
            {behaviorLocked && model ? (
              <Input
                id="billing-model-behavior"
                value={BILLING_BEHAVIOR_LABELS[model.behavior]}
                readOnly
                className="h-9 text-xs"
                aria-describedby="billing-model-behavior-hint"
              />
            ) : (
              <select
                id="billing-model-behavior"
                {...form.register("behavior")}
                className={SELECT_CLASS}
                disabled={isPending}
                aria-describedby="billing-model-behavior-hint"
              >
                {BILLING_BEHAVIORS.map((behavior) => (
                  <option key={behavior} value={behavior}>
                    {BILLING_BEHAVIOR_LABELS[behavior]}
                  </option>
                ))}
              </select>
            )}
            <p id="billing-model-behavior-hint" className="text-[10px] text-muted-foreground">
              {behaviorLocked
                ? `Locked: ${usageCount} client(s) or project(s) use this model.`
                : "Controls invoicing. It locks once a client or project uses this model."}
            </p>
            <FieldError message={errors.behavior?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="billing-model-description" className="text-xs font-medium">
              Description
            </Label>
            <Textarea
              id="billing-model-description"
              {...form.register("description")}
              rows={3}
              maxLength={500}
              placeholder="When finance should use this billing model"
              className="text-xs resize-none"
              disabled={isPending}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="billing-model-sort" className="text-xs font-medium">
                Display order
              </Label>
              <Input
                id="billing-model-sort"
                type="number"
                min={0}
                max={9999}
                {...form.register("sortOrder", { valueAsNumber: true })}
                className="h-9 text-xs tabular-nums"
                disabled={isPending}
                aria-invalid={!!errors.sortOrder}
              />
              <FieldError message={errors.sortOrder?.message} />
            </div>
            <label className="flex h-9 items-center gap-2 text-xs font-medium text-foreground">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => form.setValue("isActive", checked === true)}
                disabled={isPending}
              />
              Available for new clients and projects
            </label>
          </div>

          {serverError && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {serverError}
            </p>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {model ? "Save changes" : "Create billing model"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
