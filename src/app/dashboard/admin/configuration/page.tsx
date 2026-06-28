import React from "react";
import { prisma } from "../../../../lib/prisma";
import ConfigurationManagementClient from "../../../../components/ConfigurationManagementClient";

export default async function AdminConfigurationPage() {
  const settings = await prisma.systemSetting.findMany({
    orderBy: {
      key: "asc",
    },
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          System Configuration
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Tune organization parameters, default timesheet expected hours, approval rules, and automated dispatches.
        </p>
      </div>

      <ConfigurationManagementClient initialSettings={settings} />
    </div>
  );
}
