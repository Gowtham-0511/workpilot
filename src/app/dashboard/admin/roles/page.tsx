import React from "react";
import { prisma } from "../../../../lib/prisma";
import RolesManagementClient from "../../../../components/RolesManagementClient";

export default async function AdminRolesPage() {
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
          where: {
            isActive: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.permission.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        module: "asc",
      },
    }),
  ]);

  // Security readouts — the masthead signature for this page.
  const activeRoles = roles.filter((r) => r.isActive).length;
  const moduleCount = new Set(permissions.map((p) => p.module)).size;

  const readouts = [
    { label: "Roles", value: roles.length },
    { label: "Active", value: activeRoles, accent: "text-success" },
    { label: "Permissions", value: permissions.length },
    { label: "Modules", value: moduleCount },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            People &amp; Access · Security
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Roles &amp; Permissions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Manage role-based access control (RBAC) scopes and map granular
            permission tokens to system modules.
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

      <RolesManagementClient initialRoles={roles} permissions={permissions} />
    </div>
  );
}
