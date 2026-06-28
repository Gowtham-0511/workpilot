import React from "react";
import { getExpenses } from "../../../../actions/finance";
import ExpenseManagementClient from "../../../../components/ExpenseManagementClient";
import { ReceiptText } from "lucide-react";

export default async function ExpensesPage() {
  const expenseRes = await getExpenses();
  const expenses = expenseRes.success && expenseRes.data ? expenseRes.data : [];

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Finance
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <ReceiptText className="size-5" />
          </span>
          Expense Management
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review, approve, or reject employee reimbursement claims and their
          receipts.
        </p>
      </header>

      <ExpenseManagementClient initialExpenses={expenses} />
    </div>
  );
}
