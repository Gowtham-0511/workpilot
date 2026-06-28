import React from "react";
import { getReportsBIList } from "../../../../actions/executive";
import ExecutiveReportsClient from "../../../../components/ExecutiveReportsClient";

export default async function ExecutiveReportsPage() {
  const initialData = await getReportsBIList("workforce");

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          BI Reports & Exports Center
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Filter, analyze, and download full spreadsheets detailing timesheet compliance, project registries, and headcount allocations.
        </p>
      </div>

      <ExecutiveReportsClient initialWorkforce={initialData} />
    </div>
  );
}
