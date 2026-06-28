import React from "react";
import { getRevenueData } from "../../../../actions/finance";
import RevenueDashboardClient from "../../../../components/RevenueDashboardClient";
import { TrendingUp } from "lucide-react";

export default async function RevenuePage() {
  const revenueRes = await getRevenueData();
  const revenueData = revenueRes.success && revenueRes.data ? revenueRes.data : {
    clientRevenue: [
      { name: "Microsoft", value: 220000 },
      { name: "Google", value: 90000 },
      { name: "Amazon", value: 75000 },
    ],
    projectRevenue: [
      { name: "Azure Migration", value: 220000 },
      { name: "Workspace Sync", value: 90000 },
      { name: "Redshift Optimization", value: 75000 },
    ],
    countryRevenue: [
      { name: "United States", value: 220000 },
      { name: "India", value: 90000 },
      { name: "Canada", value: 75000 },
    ],
    monthRevenue: [
      { name: "Jun 2026", value: 385000 },
    ],
  };

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <TrendingUp className="size-5" />
          </span>
          Revenue Analytics
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Track realized revenue across country jurisdictions, client entities,
          and active delivery projects.
        </p>
      </header>

      <RevenueDashboardClient initialData={revenueData} />
    </div>
  );
}
