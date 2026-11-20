"use client";

import React, { useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { AlertCircle, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CountryRules, EnrichedWorkflowRecord, WorkflowInput } from "@/lib/workflows/rules";
import type { CanvasSelection } from "@/lib/workflows/canvasModel";
import { WorkflowCanvas } from "../canvas/WorkflowCanvas";
import { EditorInspector } from "./EditorInspector";

type Rule = CountryRules[number];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<WorkflowInput>;
  editingWorkflow: EnrichedWorkflowRecord | null;
  isPending: boolean;
  errorMsg: string;
  onSubmit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  countries: { code: string; name: string }[];
  approvers: { id: string; displayName: string; email: string }[];
  onTest: () => void;
}

/** Digs the first validation message out of a nested react-hook-form error object. */
function firstMessage(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.message === "string" && record.message) return record.message;
  for (const [key, child] of Object.entries(record)) {
    if (key === "ref" || key === "type" || key === "types") continue;
    const message = firstMessage(child);
    if (message) return message;
  }
  return undefined;
}

/** Visual (node canvas) editor for publishing a new workflow version. */
export function WorkflowEditorDialog({ open, onOpenChange, form, editingWorkflow, isPending, errorMsg, onSubmit, countries, approvers, onTest }: Props) {
  const { control, register, setValue, getValues, formState: { errors, isSubmitted } } = form;
  const rules = useWatch({ control, name: "rules" }) ?? [];
  const workflowName = useWatch({ control, name: "name" }) ?? "";
  const [selection, setSelection] = useState<CanvasSelection>({ kind: "WORKFLOW" });

  const countryName = (code: string) =>
    code === "*" ? "All other countries" : countries.find((country) => country.code === code)?.name ?? code;
  const nameOf = (userId: string) => approvers.find((user) => user.id === userId)?.displayName;
  const setRules = (next: CountryRules) => setValue("rules", next, { shouldDirty: true, shouldValidate: isSubmitted });
  const onRuleChange = (index: number, rule: Rule) => setRules(getValues("rules").map((item, position) => (position === index ? rule : item)));
  const onRemoveRule = (index: number) => {
    setRules(getValues("rules").filter((_, position) => position !== index));
    setSelection({ kind: "WORKFLOW" });
  };
  const onAddCountry = () => {
    const current = getValues("rules");
    const used = new Set(current.map((rule) => rule.countryCode));
    const code = countries.find((country) => !used.has(country.code))?.code ?? (used.has("*") ? "" : "*");
    if (!code) return;
    const fallbackAt = current.findIndex((rule) => rule.countryCode === "*");
    const insertAt = code === "*" || fallbackAt < 0 ? current.length : fallbackAt;
    setRules([...current.slice(0, insertAt), { countryCode: code, approver: "PROJECT_MANAGER" }, ...current.slice(insertAt)]);
    setSelection({ kind: "COUNTRY", ruleIndex: insertAt });
  };

  const ruleErrors = errors.rules as unknown as Record<number, Record<string, unknown> | undefined> | undefined;
  const errorFor = (target: CanvasSelection): string | undefined => {
    if (target.kind === "WORKFLOW") return errors.name?.message ?? errors.description?.message;
    const ruleError = ruleErrors?.[target.ruleIndex];
    if (target.kind === "COUNTRY") return firstMessage(ruleError?.countryCode);
    if (target.role === "TEAM_MEMBER") return firstMessage(ruleError?.levels) ?? firstMessage(ruleError?.approver);
    return firstMessage((ruleError?.roleRoutes as Record<string, unknown> | undefined)?.[target.role]);
  };
  const hasFallback = rules.some((rule) => rule.countryCode === "*");
  const formError = errors.rules?.root?.message || errors.rules?.message;

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="flex h-[92dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl xl:max-w-7xl">
        <DialogHeader className="shrink-0 space-y-1 border-b border-border px-6 py-4 pr-12 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              {editingWorkflow ? `Publish new version: ${workflowName || editingWorkflow.name}` : workflowName || "Create approval workflow"}
            </DialogTitle>
            {editingWorkflow && (
              <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-foreground">
                v{editingWorkflow.version} → v{editingWorkflow.version + 1}
              </span>
            )}
          </div>
          <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
            Read the canvas left to right: a timesheet is submitted, the employee&apos;s country picks a rule, their role on the project picks a route, and the route lists the approvers.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden">
            <div className="min-h-[420px] p-4 lg:min-h-0">
              <WorkflowCanvas rules={rules} selection={selection} onSelect={setSelection} onAddCountry={onAddCountry}
                canAddCountry={rules.length < 50} hasError={(target) => Boolean(errorFor(target))} countryName={countryName} nameOf={nameOf} />
            </div>
            <aside aria-label="Selected step settings" className="wp-scroll border-t border-border bg-muted/25 px-5 py-5 lg:overflow-y-auto lg:border-t-0 lg:border-l">
              <fieldset disabled={isPending} className="min-w-0">
                <EditorInspector selection={selection} rules={rules} countries={countries} approvers={approvers} register={register} errors={errors}
                  errorFor={errorFor} countryName={countryName} onRuleChange={onRuleChange} onRemoveRule={onRemoveRule} onTest={onTest} />
              </fieldset>
            </aside>
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-muted/30 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-xs" role="status">
              {errorMsg || formError || !hasFallback ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                  <AlertCircle className="size-3.5 shrink-0" />
                  {errorMsg || formError || "Add an \"All other countries\" rule to publish."}
                </span>
              ) : Object.keys(errors).length ? (
                <span className="font-medium text-destructive">Fix the boxes outlined in red before publishing.</span>
              ) : (
                <span className="text-muted-foreground">
                  {editingWorkflow ? `Will publish as version ${editingWorkflow.version + 1}. Submitted timesheets keep their original route.` : "New workflows start active and can be picked on projects right away."}
                </span>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="lg" className="gap-1.5" disabled={isPending} onClick={onTest}>
                <FlaskConical className="size-4" /> Test
              </Button>
              <Button type="button" variant="ghost" size="lg" disabled={isPending} onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" size="lg" disabled={isPending}>
                {isPending ? "Publishing…" : editingWorkflow ? `Publish version ${editingWorkflow.version + 1}` : "Publish workflow"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
