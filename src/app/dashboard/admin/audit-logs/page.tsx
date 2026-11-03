import React from "react";
import { prisma } from "../../../../lib/prisma";
import AuditLogsManagementClient from "../../../../components/AuditLogsManagementClient";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const [logs, users, totalLogsCount] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: {
        createdAt: "desc",
      },
      take: 200, // Fetch latest 200 records for fast initial screen load & filtering
    }),
    prisma.user.findMany({
      select: {
        id: true,
        displayName: true,
        firstName: true,
        lastName: true,
        email: true,
        employeeCode: true,
      },
      orderBy: {
        displayName: "asc",
      },
    }),
    prisma.auditLog.count(),
  ]);

  // Compute live telemetry metrics
  const uniqueActors = new Set(logs.map((l) => l.userId).filter(Boolean)).size;
  const createsCount = logs.filter(
    (l) =>
      l.action.toUpperCase().includes("CREATE") ||
      l.action.toUpperCase().includes("INSERT") ||
      l.action.toUpperCase().includes("ADD")
  ).length;
  const updatesCount = logs.filter(
    (l) =>
      l.action.toUpperCase().includes("UPDATE") ||
      l.action.toUpperCase().includes("EDIT") ||
      l.action.toUpperCase().includes("MODIFY")
  ).length;
  const deletesCount = logs.filter(
    (l) =>
      l.action.toUpperCase().includes("DELETE") ||
      l.action.toUpperCase().includes("REMOVE")
  ).length;

  const readouts = [
    { label: "Total Logs", value: totalLogsCount },
    { label: "Active Actors", value: uniqueActors, accent: "text-primary" },
    { label: "Creates", value: createsCount, accent: "text-success" },
    { label: "Updates", value: updatesCount, accent: "text-foreground" },
    {
      label: "Deletions",
      value: deletesCount,
      accent: deletesCount > 0 ? "text-destructive" : "text-muted-foreground",
    },
  ];

  // JSON serialization safety check for Next.js SSR transfer
  const serializedLogs = JSON.parse(JSON.stringify(logs));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            Security &amp; Compliance · Audit Trail
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Audit Logs
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Review security-compliant records of administrative transactions,
            database mutations, role modifications, and system activity.
          </p>
        </div>

        {/* Instrument readout telemetry strip */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-5 lg:shrink-0">
          {readouts.map((r) => (
            <div
              key={r.label}
              className="flex flex-col gap-1 bg-card px-3.5 py-3 sm:px-4"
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

      <AuditLogsManagementClient
        initialLogs={serializedLogs}
        users={users}
        totalCount={totalLogsCount}
      />
    </div>
  );
}
