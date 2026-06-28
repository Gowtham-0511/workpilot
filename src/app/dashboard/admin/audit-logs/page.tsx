import React from "react";
import { prisma } from "../../../../lib/prisma";
import AuditLogsManagementClient from "../../../../components/AuditLogsManagementClient";

export default async function AdminAuditLogsPage() {
  const [logs, users] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: {
        createdAt: "desc",
      },
      take: 100, // Fetch latest 100 records for initial screen load
    }),
    prisma.user.findMany({
      orderBy: {
        displayName: "asc",
      },
    }),
  ]);

  // JSON serialization safety check
  const serializedLogs = JSON.parse(JSON.stringify(logs));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Audit Logs
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Review security-compliant records of administrative transactions, mutations, and authentication requests.
        </p>
      </div>

      <AuditLogsManagementClient initialLogs={serializedLogs} users={users} />
    </div>
  );
}
