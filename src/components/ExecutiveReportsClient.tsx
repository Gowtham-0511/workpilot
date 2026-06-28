"use client";

import React, { useState, useTransition } from "react";
import { getReportsBIList } from "../actions/executive";
import { ClipboardList, Download, Loader2, RefreshCw } from "lucide-react";

interface ExecutiveReportsClientProps {
  initialWorkforce: any[];
}

export default function ExecutiveReportsClient({
  initialWorkforce,
}: ExecutiveReportsClientProps) {
  const [activeReport, setActiveReport] = useState<"workforce" | "projects" | "revenue" | "timesheets">("workforce");
  const [dataList, setDataList] = useState<any[]>(initialWorkforce);
  const [isPending, startTransition] = useTransition();

  const handleReportChange = async (reportType: "workforce" | "projects" | "revenue" | "timesheets") => {
    setActiveReport(reportType);
    startTransition(async () => {
      const res = await getReportsBIList(reportType);
      setDataList(res);
    });
  };

  const handleExport = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    const filename = `executive_${activeReport}_report.csv`;

    if (dataList.length === 0) return;

    // Resolve columns dynamically
    headers = Object.keys(dataList[0]);
    rows = dataList.map((item) => headers.map((h) => String(item[h] ?? "")));

    const csvContent = [headers.join(","), ...rows.map((row) => row.map(v => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Report Selection Banner */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex gap-2 border-b border-slate-900 pb-2 sm:pb-0 sm:border-b-0 overflow-x-auto scrollbar-none">
          {[
            { key: "workforce", label: "Workforce Report" },
            { key: "projects", label: "Project Registry" },
            { key: "revenue", label: "Invoicing & Revenue" },
            { key: "timesheets", label: "Timesheet Audit" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleReportChange(tab.key as any)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold select-none cursor-pointer transition-all whitespace-nowrap ${
                activeReport === tab.key
                  ? "border-blue-500 bg-blue-500/10 text-blue-400 font-bold"
                  : "border-slate-900 bg-slate-900/30 text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={handleExport}
          disabled={dataList.length === 0 || isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:shadow-blue-500/15 transition-all select-none cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* Reports Table preview */}
      <div className="rounded-2xl border border-slate-900 bg-slate-950 overflow-hidden">
        <div className="p-5 border-b border-slate-900 flex justify-between items-center">
          <div>
            <h3 className="text-sm font-bold text-white capitalize">{activeReport} Data Preview</h3>
            <p className="text-xs text-slate-400 mt-1">Audit log of system resources and classifications.</p>
          </div>
          {isPending && <RefreshCw className="h-4 w-4 text-blue-400 animate-spin" />}
        </div>

        {dataList.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-400 font-semibold bg-slate-900/10">
                  {Object.keys(dataList[0]).map((h) => (
                    <th key={h} className="p-4 uppercase tracking-wider text-[10px]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/40 text-slate-350">
                {dataList.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/10 transition-colors">
                    {Object.keys(item).map((h) => (
                      <td key={h} className="p-4">
                        {String(item[h] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
