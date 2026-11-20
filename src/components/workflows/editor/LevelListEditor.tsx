"use client";

import React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approvalLevelLabels } from "@/lib/workflows/rules";
import { SELECT_CLASS } from "../formStyles";

interface Props {
  idPrefix: string;
  levels: string[];
  onChange: (levels: string[]) => void;
  approvers: { id: string; displayName: string; email: string }[];
  ordered: boolean;
  error?: string;
  disabled?: boolean;
}

/** Edits the list of approvers for one route: project roles or named people. */
export function LevelListEditor({ idPrefix, levels, onChange, approvers, ordered, error, disabled }: Props) {
  const move = (index: number, offset: number) => {
    const next = [...levels];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  };
  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <div className="flex items-center justify-between gap-2">
        <legend className="text-xs font-medium text-foreground">Approvers</legend>
        <Button type="button" size="sm" variant="outline" disabled={levels.length >= 10} onClick={() => onChange([...levels, ""])} className="h-7 gap-1 px-2.5 text-xs">
          <Plus className="size-3.5" /> Add approver
        </Button>
      </div>
      {levels.length === 0 && <p className="rounded-lg border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">No approvers yet.</p>}
      <ol className="space-y-2">
        {levels.map((level, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted font-mono text-xs font-semibold tabular-nums text-foreground">
              {ordered ? index + 1 : "•"}
            </span>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Approver {index + 1}</span>
              <select id={`${idPrefix}-${index}`} className={SELECT_CLASS} value={level}
                onChange={(event) => onChange(levels.map((value, position) => (position === index ? event.target.value : value)))}>
                <option value="" disabled>Select an approver…</option>
                <optgroup label="Project & reporting roles">
                  {Object.entries(approvalLevelLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </optgroup>
                <optgroup label="Named people">
                  {level.startsWith("user:") && !approvers.some((user) => `user:${user.id}` === level) && <option value={level} disabled>Unavailable user</option>}
                  {approvers.map((user) => <option key={user.id} value={`user:${user.id}`}>{user.displayName} ({user.email})</option>)}
                </optgroup>
              </select>
            </label>
            {ordered && (
              <>
                <Button type="button" size="icon-sm" variant="outline" disabled={index === 0} aria-label={`Move approver ${index + 1} up`} onClick={() => move(index, -1)}>
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button type="button" size="icon-sm" variant="outline" disabled={index === levels.length - 1} aria-label={`Move approver ${index + 1} down`} onClick={() => move(index, 1)}>
                  <ArrowDown className="size-3.5" />
                </Button>
              </>
            )}
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove approver ${index + 1}`} onClick={() => onChange(levels.filter((_, position) => position !== index))}
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="size-3.5" />
            </Button>
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
