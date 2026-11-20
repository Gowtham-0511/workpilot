"use client";

import React, { useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { CountryRules } from "@/lib/workflows/rules";
import { isSameSelection, layoutCanvas, type CanvasNode, type CanvasSelection } from "@/lib/workflows/canvasModel";
import { CanvasNodeCard } from "./CanvasNodeCard";

interface Props {
  rules: CountryRules;
  selection: CanvasSelection | null;
  onSelect: (selection: CanvasSelection) => void;
  onAddCountry: () => void;
  canAddCountry: boolean;
  hasError: (selection: CanvasSelection) => boolean;
  countryName: (code: string) => string;
  nameOf: (userId: string) => string | undefined;
}

const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.15] as const;

function edgePath(from: CanvasNode, to: CanvasNode): string {
  const x1 = from.x + from.width;
  const y1 = from.y + from.height / 2;
  const x2 = to.x;
  const y2 = to.y + to.height / 2;
  const bend = Math.max(36, (x2 - x1) / 2);
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

/** Node-graph view of a workflow: submitted → country → who submits → approvers. */
export function WorkflowCanvas({ rules, selection, onSelect, onAddCountry, canAddCountry, hasError, countryName, nameOf }: Props) {
  const layout = useMemo(() => layoutCanvas(rules), [rules]);
  const byId = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);
  const [zoomIndex, setZoomIndex] = useState(2);
  const zoom = ZOOM_STEPS[zoomIndex];

  return (
    <div className="relative h-full min-h-[420px] overflow-hidden rounded-xl border border-border bg-muted/20">
      <div className="absolute right-3 top-3 z-10 flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-sm">
        <button type="button" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoomIndex((index) => index - 1)}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><Minus className="size-3.5" /></button>
        <span className="w-11 text-center font-mono text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" disabled={zoomIndex === ZOOM_STEPS.length - 1} onClick={() => setZoomIndex((index) => index + 1)}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><Plus className="size-3.5" /></button>
        <button type="button" aria-label="Reset zoom" onClick={() => setZoomIndex(3)}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-3.5" /></button>
      </div>
      <div className="wp-scroll h-full overflow-auto"
        style={{ backgroundImage: "radial-gradient(circle, var(--border) 1px, transparent 1px)", backgroundSize: `${20 * zoom}px ${20 * zoom}px` }}>
        <div style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <div className="relative origin-top-left" style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})` }}>
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0" width={layout.width} height={layout.height}>
              {layout.edges.map((edge) => {
                const from = byId.get(edge.from);
                const to = byId.get(edge.to);
                if (!from || !to) return null;
                return <path key={edge.id} d={edgePath(from, to)} fill="none" strokeWidth={1.5}
                  className={edge.muted ? "stroke-muted-foreground/30" : "stroke-muted-foreground/70"} strokeDasharray={edge.muted ? "4 4" : undefined} />;
              })}
            </svg>
            {layout.nodes.map((node) => {
              if (node.kind === "ADD_COUNTRY") {
                return canAddCountry ? (
                  <CanvasNodeCard key={node.id} node={node} selected={false} hasError={false} countryName={countryName} nameOf={nameOf} onSelect={onAddCountry} />
                ) : null;
              }
              const nodeSelection = node.selection;
              return (
                <CanvasNodeCard key={node.id} node={node} countryName={countryName} nameOf={nameOf}
                  selected={isSameSelection(selection, nodeSelection)}
                  hasError={nodeSelection ? hasError(nodeSelection) : false}
                  onSelect={() => nodeSelection && onSelect(nodeSelection)} />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
