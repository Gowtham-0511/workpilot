"use client";

import React from "react";
import { submitterRoleLabels, submitterRoles, type EnrichedWorkflowRecord } from "@/lib/workflows/rules";
import { detectSubmitterRole } from "@/lib/workflows/routeResolver";
import { LABEL_CLASS, SELECT_CLASS, segmentClass } from "../formStyles";
import { DRAFT_POLICY, EXISTING_POLICY, type RouteSimulationState } from "./useRouteSimulation";

interface Props {
  sim: RouteSimulationState;
  workflows: EnrichedWorkflowRecord[];
  countries: { code: string; name: string }[];
  projects: { id: string; projectCode: string; name: string }[];
}

function PolicySelect({ sim, workflows }: Pick<Props, "sim" | "workflows">) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="sim-policy" className={LABEL_CLASS}>Workflow</label>
        {sim.mode === "PEOPLE" && sim.policyPinned && (
          <button type="button" onClick={sim.followProjectPolicy} className="text-xs font-medium text-primary hover:underline">
            Use the project&apos;s workflow
          </button>
        )}
      </div>
      <select id="sim-policy" value={sim.policy} onChange={(event) => sim.choosePolicy(event.target.value)} className={SELECT_CLASS}>
        {sim.hasDraft && <option value={DRAFT_POLICY}>Unsaved changes in the editor</option>}
        <option value={EXISTING_POLICY}>Existing manager approval rules (no workflow)</option>
        {workflows.map((workflow) => (
          <option key={workflow.id} value={workflow.id}>
            {workflow.name} (v{workflow.version}){workflow.isActive ? "" : " — inactive"}
          </option>
        ))}
      </select>
      {sim.mode === "PEOPLE" && !sim.policyPinned && (
        <p className="text-xs text-muted-foreground">Following the workflow this person&apos;s timesheets really use.</p>
      )}
    </div>
  );
}

function PeopleControls({ sim, projects }: Pick<Props, "sim" | "projects">) {
  if (!projects.length) {
    return <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">No active projects to simulate. Use a what-if scenario instead.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor="sim-project" className={LABEL_CLASS}>Project</label>
        <select id="sim-project" value={sim.projectId} onChange={(event) => sim.selectProject(event.target.value)} className={SELECT_CLASS}>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.projectCode} — {project.name}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="sim-employee" className={LABEL_CLASS}>Who submits the timesheet</label>
        <select id="sim-employee" value={sim.employeeId} onChange={(event) => sim.selectEmployee(event.target.value)} className={SELECT_CLASS} disabled={!sim.submitters.length}>
          {!sim.submitters.length && <option value="">Nobody is allocated or leading this project</option>}
          {sim.submitters.map((person) => (
            <option key={person.id} value={person.id}>
              {person.displayName} — {sim.project ? submitterRoleLabels[detectSubmitterRole(person.id, sim.project)] : ""}
              {person.countryCode ? ` · ${person.countryCode}` : ""}
            </option>
          ))}
        </select>
      </div>
      {sim.employee && !sim.employee.countryCode && (
        <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-400">This person has no employment country, so the fallback rule applies.</p>
      )}
    </div>
  );
}

const LEADER_TOGGLES = [
  { key: "hasProjectManager", label: "Project Manager", role: "PROJECT_MANAGER" },
  { key: "hasDeliveryManager", label: "Delivery Manager", role: "DELIVERY_MANAGER" },
  { key: "hasOffshoreLead", label: "Offshore Lead", role: "OFFSHORE_LEAD" },
  { key: "hasOnsiteLead", label: "On-site Lead", role: "ONSITE_LEAD" },
  { key: "hasReportingManager", label: "Reporting Manager", role: null },
] as const;

function WhatIfControls({ sim, countries }: Pick<Props, "sim" | "countries">) {
  const { whatIf } = sim;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className={LABEL_CLASS}>Submitting employee&apos;s role on the project</span>
        <div role="group" aria-label="Submitting role" className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {submitterRoles.map((role) => (
            <button key={role} type="button" aria-pressed={whatIf.role === role} onClick={() => sim.updateWhatIf({ role })} className={segmentClass(whatIf.role === role)}>
              {submitterRoleLabels[role]}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="sim-country" className={LABEL_CLASS}>Employment country</label>
        <select id="sim-country" value={whatIf.countryCode} onChange={(event) => sim.updateWhatIf({ countryCode: event.target.value })} className={SELECT_CLASS}>
          {countries.map((country) => <option key={country.code} value={country.code}>{country.code} — {country.name}</option>)}
          <option value="ZZ">Unlisted country (uses the fallback rule)</option>
        </select>
      </div>
      <fieldset className="space-y-2 border-t border-border pt-4">
        <legend className={LABEL_CLASS}>Who is assigned</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LEADER_TOGGLES.map((toggle) => {
            const isSelf = toggle.role === whatIf.role;
            return (
              <label key={toggle.key} className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground">
                <input type="checkbox" className="size-4 rounded border-input accent-primary" disabled={isSelf}
                  checked={isSelf || whatIf[toggle.key]} onChange={(event) => {
                    const patch: Partial<Record<(typeof LEADER_TOGGLES)[number]["key"], boolean>> = {};
                    patch[toggle.key] = event.target.checked;
                    sim.updateWhatIf(patch);
                  }} />
                <span>{toggle.label}{isSelf ? " (the submitter)" : " assigned"}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** Left column of the simulator: real people or a what-if scenario. */
export function SimulatorControls({ sim, workflows, countries, projects }: Props) {
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Simulation type" className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted/60 p-1">
        {([["PEOPLE", "Real people"], ["WHAT_IF", "What-if scenario"]] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={sim.mode === value} onClick={() => sim.setMode(value)}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${sim.mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>
      <PolicySelect sim={sim} workflows={workflows} />
      {sim.mode === "PEOPLE" ? <PeopleControls sim={sim} projects={projects} /> : <WhatIfControls sim={sim} countries={countries} />}
    </div>
  );
}
