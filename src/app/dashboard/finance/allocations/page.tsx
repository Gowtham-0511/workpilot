import React from "react";
import { Scale } from "lucide-react";
import { getFinanceAllocations } from "../../../../actions/finance-allocations";
import FinanceAllocationsClient from "../../../../components/FinanceAllocationsClient";

export default async function FinanceAllocationsPage() {
  const res = await getFinanceAllocations();
  const employees = res.success ? res.data.employees : [];

  return (
    <div className="space-y-6">
      <header>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Scale className="size-5" />
          </span>
          Allocation Balancing
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          When an employee is assigned to multiple projects their allocation can
          exceed 100%. Scale any employee&apos;s allocations to rebalance them
          proportionally to a 100% week.
        </p>
      </header>

      <FinanceAllocationsClient initialEmployees={employees} />
    </div>
  );
}
