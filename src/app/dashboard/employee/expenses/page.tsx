import React from "react";
import { getCurrentUser } from "@/lib/auth";
import {
  getEmployeeProjects,
  getCurrencies,
  getExpenseHistory,
} from "@/actions/employee";
import EmployeeExpensesClient from "@/components/EmployeeExpensesClient";
import { Receipt } from "lucide-react";

export default async function EmployeeExpensesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [projectsResult, currenciesResult, historyResult] = await Promise.all([
    getEmployeeProjects(user.id),
    getCurrencies(),
    getExpenseHistory(user.id),
  ]);

  const projects =
    projectsResult.success && projectsResult.data ? projectsResult.data : [];
  const currencies =
    currenciesResult.success && currenciesResult.data
      ? currenciesResult.data
      : [];
  const expenses =
    historyResult.success && historyResult.data ? historyResult.data : [];

  return (
    <div className="space-y-7">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Reimbursements
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Receipt className="size-5" />
          </span>
          Expenses
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Submit new expenses and track their approval status.
        </p>
      </header>

      <EmployeeExpensesClient
        projects={projects}
        currencies={currencies}
        expenses={expenses}
        employeeId={user.id}
      />
    </div>
  );
}
