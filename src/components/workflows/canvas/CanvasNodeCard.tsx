"use client";

import React from "react";
import { AlertTriangle, Globe, Plus, ShieldCheck, UserRound, Users, Zap, type LucideIcon } from "lucide-react";
import { submitterRoleLabels } from "@/lib/workflows/rules";
import { levelSourceLabel, type CanvasNode } from "@/lib/workflows/canvasModel";

interface Props {
  node: CanvasNode;
  selected: boolean;
  hasError: boolean;
  countryName: (code: string) => string;
  nameOf: (userId: string) => string | undefined;
  onSelect: () => void;
}

const MODE_JOIN = { ANY: "or", ALL: "and", SEQUENTIAL: "then" } as const;

function Port({ side }: { side: "left" | "right" }) {
  return <span aria-hidden="true" className={`absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-background bg-muted-foreground/60 ${side === "left" ? "-left-[5px]" : "-right-[5px]"}`} />;
}

function Header({ icon: Icon, tone, eyebrow, title }: { icon: LucideIcon; tone: string; eyebrow: string; title: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="size-4" strokeWidth={2} /></span>
      <span className="min-w-0 text-left">
        <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{eyebrow}</span>
        <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
      </span>
    </span>
  );
}

function ApprovalBody({ node, nameOf }: { node: Extract<CanvasNode, { kind: "APPROVAL" }>; nameOf: Props["nameOf"] }) {
  const visible = node.levels.slice(0, 4);
  return (
    <span className="flex h-full flex-col gap-1.5 text-left">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" strokeWidth={2} /> {node.title}
        </span>
        {node.warning && <AlertTriangle className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-label={node.warning} />}
      </span>
      <span className="space-y-1">
        {visible.length === 0 && <span className="block text-xs text-destructive">Choose at least one approver</span>}
        {visible.map((level, index) => (
          <span key={`${level}-${index}`} className="flex items-center gap-1.5 text-xs">
            <span className="w-8 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
              {index === 0 ? "" : node.mode ? MODE_JOIN[node.mode] : "else"}
            </span>
            <span className={`truncate rounded-md px-1.5 py-0.5 font-medium ${level ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>
              {levelSourceLabel(level, nameOf)}
            </span>
          </span>
        ))}
        {node.levels.length > 4 && <span className="block pl-10 text-[11px] text-muted-foreground">+{node.levels.length - 4} more</span>}
      </span>
    </span>
  );
}

function NodeContent({ node, countryName, nameOf }: Omit<Props, "selected" | "hasError" | "onSelect">) {
  switch (node.kind) {
    case "TRIGGER":
      return <Header icon={Zap} tone="bg-amber-500/15 text-amber-700 dark:text-amber-400" eyebrow="When" title="Timesheet submitted" />;
    case "COUNTRY":
      return <Header icon={Globe} tone="bg-sky-500/15 text-sky-700 dark:text-sky-400" eyebrow={node.countryCode === "*" ? "Fallback" : "Employee country"} title={countryName(node.countryCode)} />;
    case "ROLE":
      return <Header icon={node.role === "TEAM_MEMBER" ? Users : UserRound} tone={node.custom ? "bg-violet-500/15 text-violet-700 dark:text-violet-400" : "bg-muted text-muted-foreground"}
        eyebrow={node.role === "TEAM_MEMBER" ? "Submitted by" : node.custom ? "Custom route" : "Default route"} title={submitterRoleLabels[node.role]} />;
    case "APPROVAL":
      return <ApprovalBody node={node} nameOf={nameOf} />;
    case "ADD_COUNTRY":
      return <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Plus className="size-4" /> Add country</span>;
  }
}

/** One node on the workflow canvas. Every node is a button so the canvas works by keyboard. */
export function CanvasNodeCard(props: Props) {
  const { node, selected, hasError, onSelect } = props;
  const muted = (node.kind === "ROLE" || node.kind === "APPROVAL") && !node.custom;
  const border = hasError ? "border-destructive ring-2 ring-destructive/20"
    : selected ? "border-primary ring-2 ring-primary/25"
      : node.kind === "ADD_COUNTRY" ? "border-dashed border-border"
        : "border-border hover:border-primary/50";
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected}
      className={`absolute rounded-xl border bg-card px-3 py-2.5 text-left shadow-sm transition-[border-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${border} ${muted ? "opacity-75" : ""}`}
      style={{ left: node.x, top: node.y, width: node.width, height: node.height }}>
      {node.kind !== "TRIGGER" && node.kind !== "ADD_COUNTRY" && <Port side="left" />}
      {node.kind !== "APPROVAL" && node.kind !== "ADD_COUNTRY" && <Port side="right" />}
      <NodeContent {...props} />
    </button>
  );
}
