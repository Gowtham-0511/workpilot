import React from "react";
import { prisma } from "@/lib/prisma";
import ConfigurationManagementClient from "@/components/ConfigurationManagementClient";

export const dynamic = "force-dynamic";

export default async function AdminConfigurationPage() {
  const settings = await prisma.systemSetting.findMany({
    orderBy: {
      key: "asc",
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Administration · Global Parameters
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          System Configuration
        </h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Configure enterprise profile, timesheet expected hours, approval routing policies, and automated dispatch schedules.
        </p>
      </div>

      {/* Main Settings Interface */}
      <ConfigurationManagementClient initialSettings={settings} />
    </div>
  );
}
