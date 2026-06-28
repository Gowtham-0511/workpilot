import React from "react";
import { prisma } from "../../../../lib/prisma";
import WorkflowsManagementClient from "../../../../components/WorkflowsManagementClient";

export default async function AdminWorkflowsPage() {
  const [workflows, countries, roles] = await Promise.all([
    prisma.approvalWorkflow.findMany({
      include: {
        country: true,
        approverRole: true,
      },
      orderBy: {
        sequence: "asc",
      },
    }),
    prisma.country.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.role.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  // Workflow readouts — the masthead signature for this page.
  const projectSteps = workflows.filter(
    (w) => w.employeeStatus === "PROJECT"
  ).length;
  const benchSteps = workflows.filter(
    (w) => w.employeeStatus === "BENCH"
  ).length;
  const globalRules = workflows.filter((w) => !w.countryId).length;

  const readouts = [
    { label: "Steps", value: workflows.length },
    { label: "Project", value: projectSteps },
    { label: "Bench", value: benchSteps },
    { label: "Global Rules", value: globalRules },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            System · Approvals
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Approval Workflows
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Configure the multi-level sequences that approve weekly timesheets by
            country and allocation type.
          </p>
        </div>

        {/* Instrument readout strip */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 lg:shrink-0">
          {readouts.map((r) => (
            <div
              key={r.label}
              className="flex flex-col gap-1 bg-card px-3 py-3 sm:px-4"
            >
              <dt className="font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                {r.label}
              </dt>
              <dd className="font-display text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <WorkflowsManagementClient
        initialWorkflows={workflows}
        countries={countries}
        roles={roles}
      />
    </div>
  );
}
