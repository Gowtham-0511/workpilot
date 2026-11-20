"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { EnrichedWorkflowRecord } from "@/lib/workflows/rules";
import type { SimulationDirectory } from "@/lib/workflows/simulationData";
import { SimulationResultPanel } from "./SimulationResultPanel";
import { SimulatorControls } from "./SimulatorControls";
import { DRAFT_POLICY, EXISTING_POLICY, useRouteSimulation, type SimulatorDraft } from "./useRouteSimulation";

interface Props {
  onClose: () => void;
  workflows: EnrichedWorkflowRecord[];
  countries: { code: string; name: string }[];
  simulation: SimulationDirectory;
  namedApprovers: { id: string; displayName: string; email: string }[];
  /** Unsaved editor rules to test; the simulator starts on them when given. */
  draft: SimulatorDraft | null;
  initialWorkflowId: string | null;
  /** Opens the editor for a published workflow, or returns to the open editor for the draft. */
  onEditWorkflow: (workflowId: string | null) => void;
}

/** Mount only while open so each opening starts from a fresh scenario. */
export function RouteSimulatorDialog({ onClose, workflows, countries, simulation, namedApprovers, draft, initialWorkflowId, onEditWorkflow }: Props) {
  const sim = useRouteSimulation({ workflows, simulation, namedApprovers, draft, initialWorkflowId });
  const countryName = (code: string) => {
    if (code === "*") return "All other countries";
    const country = countries.find((item) => item.code === code.toUpperCase());
    return country ? country.name : code;
  };
  const editTarget = sim.policy === DRAFT_POLICY ? null : sim.policy === EXISTING_POLICY ? undefined : sim.policy;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl lg:max-w-5xl">
        <DialogHeader className="shrink-0 space-y-1 border-b border-border px-6 py-4 pr-12 text-left">
          <DialogTitle className="text-base font-semibold tracking-tight text-foreground">Approval route simulator</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Pick a real person on a project to see exactly who approves their timesheet, or try a what-if scenario.
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden">
          <div className="wp-scroll px-6 py-5 lg:overflow-y-auto">
            <SimulatorControls sim={sim} workflows={workflows} countries={countries}
              projects={simulation.projects.map(({ id, projectCode, name }) => ({ id, projectCode, name }))} />
          </div>
          <aside aria-label="Simulation result" aria-live="polite" className="wp-scroll border-t border-border bg-muted/25 px-5 py-5 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <SimulationResultPanel sim={sim} countryName={countryName}
              onEditWorkflow={editTarget === undefined ? undefined : () => onEditWorkflow(editTarget)} />
          </aside>
        </div>
        <div className="flex shrink-0 justify-end border-t border-border bg-muted/30 px-6 py-3.5">
          <Button type="button" variant="outline" size="lg" onClick={onClose}>Close simulator</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
