"use client";

import { useMemo, useState } from "react";
import {
  approvalLevelLabels,
  type CountryRules,
  type EnrichedWorkflowRecord,
} from "@/lib/workflows/rules";
import {
  buildWhatIfInput,
  simulateRoute,
  WHAT_IF_SUBMITTER,
  type SimulationInput,
  type SimulationOutcome,
  type WhatIfScenario,
} from "@/lib/workflows/routeSimulation";
import {
  effectiveWorkflowId,
  projectSubmitters,
  type SimulationDirectory,
  type SimulationPerson,
  type SimulationProject,
} from "@/lib/workflows/simulationData";

export type SimulatorMode = "PEOPLE" | "WHAT_IF";
export const DRAFT_POLICY = "__draft__";
export const EXISTING_POLICY = "__existing__";

export interface SimulatorDraft {
  name: string;
  rules: CountryRules;
}

interface Options {
  workflows: EnrichedWorkflowRecord[];
  simulation: SimulationDirectory;
  namedApprovers: { id: string; displayName: string; email: string }[];
  draft: SimulatorDraft | null;
  initialWorkflowId: string | null;
}

const DEFAULT_WHAT_IF: Omit<WhatIfScenario, "rules"> = {
  role: "TEAM_MEMBER",
  countryCode: "IN",
  hasProjectManager: true,
  hasDeliveryManager: true,
  hasOffshoreLead: true,
  hasOnsiteLead: true,
  hasReportingManager: true,
};

function policyForPerson(project: SimulationProject | undefined, employeeId: string): string {
  if (!project || !employeeId) return EXISTING_POLICY;
  return effectiveWorkflowId(project, employeeId) ?? EXISTING_POLICY;
}

/** State and derived outcome for the approval route simulator. */
export function useRouteSimulation({ workflows, simulation, namedApprovers, draft, initialWorkflowId }: Options) {
  const people = useMemo(() => new Map<string, SimulationPerson>(simulation.people.map((person) => [person.id, person])), [simulation.people]);
  const firstProject = simulation.projects[0];
  const [mode, setMode] = useState<SimulatorMode>(firstProject && !draft ? "PEOPLE" : "WHAT_IF");
  const [projectId, setProjectId] = useState(firstProject?.id ?? "");
  const project = simulation.projects.find((item) => item.id === projectId);
  const submitters = useMemo(
    () => (project ? projectSubmitters(project).map((id) => people.get(id)).filter((person): person is SimulationPerson => Boolean(person)) : []),
    [project, people]
  );
  const [employeeId, setEmployeeId] = useState(firstProject ? projectSubmitters(firstProject)[0] ?? "" : "");
  const initialPolicy = draft ? DRAFT_POLICY : initialWorkflowId ?? policyForPerson(firstProject, employeeId);
  const [policy, setPolicy] = useState<string>(initialPolicy);
  const [policyPinned, setPolicyPinned] = useState(Boolean(draft || initialWorkflowId));
  const [whatIf, setWhatIf] = useState(DEFAULT_WHAT_IF);

  const selectProject = (id: string) => {
    const next = simulation.projects.find((item) => item.id === id);
    const nextEmployee = next ? projectSubmitters(next)[0] ?? "" : "";
    setProjectId(id);
    setEmployeeId(nextEmployee);
    if (!policyPinned) setPolicy(policyForPerson(next, nextEmployee));
  };
  const selectEmployee = (id: string) => {
    setEmployeeId(id);
    if (!policyPinned) setPolicy(policyForPerson(project, id));
  };
  const choosePolicy = (value: string) => {
    setPolicy(value);
    setPolicyPinned(true);
  };
  const followProjectPolicy = () => {
    setPolicyPinned(false);
    setPolicy(policyForPerson(project, employeeId));
  };

  const rules: CountryRules | null =
    policy === DRAFT_POLICY ? draft?.rules ?? null
      : policy === EXISTING_POLICY ? null
        : workflows.find((workflow) => workflow.id === policy)?.rules ?? null;
  const policyLabel =
    policy === DRAFT_POLICY ? `${draft?.name || "Unsaved workflow"} (unsaved changes)`
      : policy === EXISTING_POLICY ? "Existing manager approval rules"
        : (() => {
          const workflow = workflows.find((item) => item.id === policy);
          return workflow ? `${workflow.name} (v${workflow.version})` : "Existing manager approval rules";
        })();

  const employee = people.get(employeeId);
  const input: SimulationInput | null =
    mode === "WHAT_IF"
      ? buildWhatIfInput({ ...whatIf, rules })
      : project && employee
        ? {
          employeeId: employee.id,
          countryCode: employee.countryCode ?? "",
          reportingManagerId: employee.reportingManagerId,
          rules,
          project,
        }
        : null;
  const outcome: SimulationOutcome | null = input ? simulateRoute(input) : null;

  const nameOf = (id: string): string | undefined => {
    if (mode === "WHAT_IF") {
      if (id === WHAT_IF_SUBMITTER) return "the submitting employee";
      const role = approvalLevelLabels[id as keyof typeof approvalLevelLabels];
      if (role) return role;
    }
    return people.get(id)?.displayName ?? namedApprovers.find((user) => user.id === id)?.displayName;
  };
  const emailOf = (id: string) => people.get(id)?.email ?? namedApprovers.find((user) => user.id === id)?.email;
  const isInactive = (id: string) => mode === "PEOPLE" && people.get(id)?.isActive === false;

  return {
    mode, setMode,
    policy, choosePolicy, policyPinned, followProjectPolicy, policyLabel,
    hasDraft: Boolean(draft),
    projectId, project, selectProject,
    employeeId, employee, selectEmployee, submitters,
    whatIf, updateWhatIf: (patch: Partial<typeof DEFAULT_WHAT_IF>) => setWhatIf((current) => ({ ...current, ...patch })),
    countryCode: mode === "WHAT_IF" ? whatIf.countryCode : employee?.countryCode ?? null,
    outcome, nameOf, emailOf, isInactive,
  };
}

export type RouteSimulationState = ReturnType<typeof useRouteSimulation>;
