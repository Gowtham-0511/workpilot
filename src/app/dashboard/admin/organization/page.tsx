import React from "react";
import { prisma } from "../../../../lib/prisma";
import OrganizationManagementClient from "../../../../components/OrganizationManagementClient";

export default async function AdminOrganizationPage() {
  const [departments, designations, projectRoles] = await Promise.all([
    prisma.department.findMany({
      orderBy: {
        code: "asc",
      },
    }),
    prisma.designation.findMany({
      orderBy: {
        level: "asc",
      },
    }),
    prisma.projectRole.findMany({
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  // Structure readouts — the masthead signature for this page.
  const activeUnits =
    departments.filter((d) => d.isActive).length +
    designations.filter((d) => d.isActive).length +
    projectRoles.filter((r) => r.isActive).length;

  const readouts = [
    { label: "Departments", value: departments.length },
    { label: "Designations", value: designations.length },
    { label: "Project Roles", value: projectRoles.length },
    { label: "Active", value: activeUnits, accent: "text-success" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Organization · Structure
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Organization Units
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Manage departments, hierarchical designation levels, and project
            roles used across the organization.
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
              <dd
                className={`font-display text-xl font-semibold tabular-nums sm:text-2xl ${
                  r.accent ?? "text-foreground"
                }`}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <OrganizationManagementClient
        initialDepartments={departments}
        initialDesignations={designations}
        initialProjectRoles={projectRoles}
      />
    </div>
  );
}
