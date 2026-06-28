"use client";

import React, { useState } from "react";
import {
  TrendingUp,
  Globe,
  Briefcase,
  FolderKanban,
  Calendar,
} from "lucide-react";

interface RevenueItem {
  name: string;
  value: number;
}

interface RevenueData {
  clientRevenue: RevenueItem[];
  projectRevenue: RevenueItem[];
  countryRevenue: RevenueItem[];
  monthRevenue: RevenueItem[];
}

interface RevenueDashboardClientProps {
  initialData: RevenueData;
}

const TABS = [
  { key: "country", label: "By Country", icon: Globe },
  { key: "client", label: "By Client", icon: Briefcase },
  { key: "project", label: "By Project", icon: FolderKanban },
  { key: "month", label: "By Month", icon: Calendar },
] as const;

export default function RevenueDashboardClient({
  initialData,
}: RevenueDashboardClientProps) {
  const [activeChart, setActiveChart] = useState<
    "country" | "client" | "project" | "month"
  >("country");

  const currentChartData =
    activeChart === "country"
      ? initialData.countryRevenue
      : activeChart === "client"
      ? initialData.clientRevenue
      : activeChart === "project"
      ? initialData.projectRevenue
      : initialData.monthRevenue;

  const totalRevenue = initialData.countryRevenue.reduce(
    (sum, item) => sum + item.value,
    0
  );

  const maxValue = currentChartData.reduce(
    (max, item) => Math.max(max, item.value),
    1
  );

  return (
    <div className="space-y-6">
      {/* Total revenue banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Aggregate Paid Revenue
          </span>
          <span className="mt-2 block font-display text-3xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
            ${totalRevenue.toLocaleString()}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeChart === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveChart(tab.key)}
                aria-pressed={active}
                className={`inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Visual chart */}
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <TrendingUp className="size-4.5 text-primary" />
            Revenue Distribution
          </h3>

          {currentChartData.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted-foreground">
              No revenue distributions calculated yet. Check paid invoice
              statuses.
            </div>
          ) : (
            <div className="space-y-4">
              {currentChartData.map((item, idx) => {
                const percent = Math.round((item.value / maxValue) * 100);
                const share = Math.round(
                  (item.value / (totalRevenue || 1)) * 100
                );
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-foreground">{item.name}</span>
                      <span className="text-muted-foreground tabular-nums">
                        ${item.value.toLocaleString()} ({share}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Breakdown list */}
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="text-base font-semibold text-foreground">
            Summary Figures
          </h3>
          <div className="divide-y divide-border">
            {currentChartData.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-3 text-xs"
              >
                <span className="font-semibold text-foreground">
                  {item.name}
                </span>
                <span className="font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                  ${item.value.toLocaleString()}
                </span>
              </div>
            ))}
            {currentChartData.length === 0 && (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No items to list.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
