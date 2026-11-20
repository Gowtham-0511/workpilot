"use client";

import React from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { FlaskConical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CountryRules, WorkflowInput } from "@/lib/workflows/rules";
import type { CanvasSelection } from "@/lib/workflows/canvasModel";
import { INPUT_CLASS, LABEL_CLASS, SELECT_CLASS } from "../formStyles";
import { RouteInspector } from "./RouteInspector";

type Rule = CountryRules[number];

interface Props {
  selection: CanvasSelection;
  rules: CountryRules;
  countries: { code: string; name: string }[];
  approvers: { id: string; displayName: string; email: string }[];
  register: UseFormRegister<WorkflowInput>;
  errors: FieldErrors<WorkflowInput>;
  errorFor: (selection: CanvasSelection) => string | undefined;
  countryName: (code: string) => string;
  onRuleChange: (index: number, rule: Rule) => void;
  onRemoveRule: (index: number) => void;
  onTest: () => void;
}

function WorkflowPanel({ register, errors, rules, onTest }: Pick<Props, "register" | "errors" | "rules" | "onTest">) {
  const customRoutes = rules.reduce((count, rule) => count + Object.keys(rule.roleRoutes ?? {}).length, 0);
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Workflow details</h3>
      <div className="space-y-1.5">
        <label htmlFor="wf-name" className={LABEL_CLASS}>Workflow name <span className="text-destructive" aria-hidden="true">*</span></label>
        <input id="wf-name" type="text" maxLength={100} {...register("name")} aria-invalid={Boolean(errors.name)} placeholder="e.g. Standard Delivery Approvals" className={INPUT_CLASS} />
        {errors.name && <p role="alert" className="text-xs text-destructive">{errors.name.message}</p>}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="wf-desc" className={LABEL_CLASS}>Description</label>
        <textarea id="wf-desc" rows={3} maxLength={500} {...register("description")} placeholder="Who this workflow is for and how it routes approvals"
          className={`${INPUT_CLASS} h-auto py-2`} />
        {errors.description && <p role="alert" className="text-xs text-destructive">{errors.description.message}</p>}
      </div>
      <dl className="divide-y divide-border rounded-lg border border-border bg-card text-xs">
        <div className="flex justify-between px-3 py-2"><dt className="text-muted-foreground">Country rules</dt><dd className="font-mono tabular-nums">{rules.length}</dd></div>
        <div className="flex justify-between px-3 py-2"><dt className="text-muted-foreground">Custom role routes</dt><dd className="font-mono tabular-nums">{customRoutes}</dd></div>
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Click any box on the canvas to change it. Each country decides who approves Team Members, and can give Project Managers, Delivery Managers and leads their own route.
      </p>
      <Button type="button" variant="outline" className="w-full gap-1.5" onClick={onTest}><FlaskConical className="size-4" /> Test with real people</Button>
    </div>
  );
}

function CountryPanel({ rules, ruleIndex, countries, error, onRuleChange, onRemoveRule }: Pick<Props, "rules" | "countries" | "onRuleChange" | "onRemoveRule"> & { ruleIndex: number; error?: string }) {
  const rule = rules[ruleIndex];
  const used = new Set(rules.filter((_, index) => index !== ruleIndex).map((item) => item.countryCode));
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Employee country</h3>
      <div className="space-y-1.5">
        <label htmlFor={`country-${ruleIndex}`} className={LABEL_CLASS}>Applies to employees employed in</label>
        <select id={`country-${ruleIndex}`} className={SELECT_CLASS} value={rule.countryCode} onChange={(event) => onRuleChange(ruleIndex, { ...rule, countryCode: event.target.value })}>
          <option value="*" disabled={used.has("*")}>All other countries (fallback)</option>
          {countries.map((country) => <option key={country.code} value={country.code} disabled={used.has(country.code)}>{country.code} — {country.name}</option>)}
        </select>
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {rule.countryCode === "*" ? "Used for every country that has no rule of its own. Every workflow needs one." : "Employees whose employment country matches use this rule. Everyone else uses the fallback."}
      </p>
      <Button type="button" variant="outline" disabled={rules.length <= 1} onClick={() => onRemoveRule(ruleIndex)}
        className="w-full gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive">
        <Trash2 className="size-4" /> Remove this country
      </Button>
    </div>
  );
}

/** Right-hand panel of the workflow editor; shows the settings for the selected node. */
export function EditorInspector(props: Props) {
  const { selection, rules, countryName, errorFor } = props;
  if (selection.kind === "WORKFLOW") return <WorkflowPanel {...props} />;
  const rule = rules[selection.ruleIndex];
  if (!rule) return <WorkflowPanel {...props} />;
  if (selection.kind === "COUNTRY") return <CountryPanel {...props} ruleIndex={selection.ruleIndex} error={errorFor(selection)} />;
  return (
    <RouteInspector rule={rule} ruleIndex={selection.ruleIndex} role={selection.role} approvers={props.approvers}
      countryLabel={countryName(rule.countryCode)} error={errorFor(selection)}
      onChange={(next) => props.onRuleChange(selection.ruleIndex, next)} />
  );
}
