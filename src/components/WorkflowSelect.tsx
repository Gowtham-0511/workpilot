"use client";
import { useId } from "react";
import Link from "next/link";
import { approverLabels, type WorkflowOption } from "../lib/workflows/rules";

export default function WorkflowSelect({ options, value, onChange, disabled, inheritedLabel = "Existing manager approval rules", label = "Approval workflow", inheritedWorkflowId, countryCode, ownerCategory }: {
  options: WorkflowOption[]; value: string; onChange: (id: string) => void; disabled?: boolean; inheritedLabel?: string; label?: string;
  inheritedWorkflowId?: string; countryCode?: string; ownerCategory?: "TEAM_MEMBER" | "PROJECT_MANAGER" | "DELIVERY_MANAGER";
}) {
  const id = useId();
  const selected = options.find(option => option.id === (value || inheritedWorkflowId));
  const matchingRule = selected?.rules.find(rule => rule.countryCode === countryCode) ?? selected?.rules.find(rule => rule.countryCode === "*");
  return <div className="min-w-0 space-y-2">
    <label htmlFor={id} className="block text-xs font-semibold text-foreground">{label}</label>
    <select id={id} value={value} onChange={event => onChange(event.target.value)} disabled={disabled} aria-describedby={`${id}-preview`}
      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
      <option value="">{inheritedLabel}</option>
      {options.map(option => <option key={option.id} value={option.id}>{option.name} · v{option.version}</option>)}
      {value && !selected && <option value={value}>Previously selected workflow (inactive)</option>}
    </select>
    <div id={`${id}-preview`} className="space-y-1 text-xs text-muted-foreground" aria-live="polite">
      {ownerCategory === "PROJECT_MANAGER" ? <p>This employee’s entries → their reporting manager.</p>
        : ownerCategory === "DELIVERY_MANAGER" ? <p>This employee’s entries → Project Manager.</p>
        : countryCode && matchingRule ? <p>This employee ({countryCode}) → {approverLabels[matchingRule.approver]}.</p>
        : selected ? selected.rules.map(rule => <p key={rule.countryCode}>{rule.countryCode === "*" ? "Other countries" : rule.countryCode}: {approverLabels[rule.approver]}</p>) : <p>{inheritedLabel}.</p>}
      <p>Delivery Manager → Project Manager. Project Manager → reporting manager.</p>
    </div>
    {!options.length && (
      <Link
        href="/dashboard/finance/workflows"
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-primary underline"
      >
        Create an approval workflow (New Tab)
      </Link>
    )}
  </div>;
}
