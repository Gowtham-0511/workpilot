"use client";

import React, { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { submitExpense } from "@/actions/employee";
import {
  Receipt,
  Plus,
  X,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Upload,
  FileText,
  AlertCircle,
  CircleCheck,
  Wallet,
  ReceiptText,
} from "lucide-react";

interface ProjectOption {
  id: string;
  name: string;
  projectCode: string;
}

interface CurrencyOption {
  id: string;
  code: string;
  name: string;
  symbol: string;
}

interface ExpenseHistoryItem {
  id: string;
  expenseType: string;
  amount: number;
  currency: string;
  currencyCode: string;
  projectName: string;
  description: string | null;
  status: string;
  expenseDate: string;
  createdAt: string;
}

interface EmployeeExpensesClientProps {
  projects: ProjectOption[];
  currencies: CurrencyOption[];
  expenses: ExpenseHistoryItem[];
  employeeId: string;
}

const EXPENSE_TYPES = [
  "Travel",
  "Accommodation",
  "Meals",
  "Equipment",
  "Software",
  "Training",
  "Subscriptions",
  "Communication",
  "Office Supplies",
  "Other",
];

const fieldCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
const labelCls =
  "mb-1 block font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground";

function statusMeta(status: string) {
  switch (status) {
    case "PENDING":
      return {
        cls: "bg-warning/15 text-warning",
        accent: "border-l-warning/45",
        icon: Clock,
      };
    case "APPROVED":
      return {
        cls: "bg-success/12 text-success",
        accent: "border-l-success/45",
        icon: CheckCircle2,
      };
    case "REJECTED":
      return {
        cls: "bg-destructive/12 text-destructive",
        accent: "border-l-destructive/45",
        icon: XCircle,
      };
    default:
      return {
        cls: "bg-muted text-muted-foreground",
        accent: "border-l-border",
        icon: Clock,
      };
  }
}

function StatTile({
  label,
  value,
  accent,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  accent?: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 font-clock text-[0.56rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="size-3" />
        {label}
      </p>
      <p
        className={cn(
          "mt-2 font-clock text-2xl font-semibold tabular-nums",
          accent ?? "text-foreground"
        )}
      >
        {value}
      </p>
    </div>
  );
}

export default function EmployeeExpensesClient({
  projects,
  currencies,
  expenses,
  employeeId,
}: EmployeeExpensesClientProps) {
  const [showForm, setShowForm] = useState(false);
  const [expenseType, setExpenseType] = useState(EXPENSE_TYPES[0]);
  const [amount, setAmount] = useState("");
  const [currencyId, setCurrencyId] = useState(currencies[0]?.id || "");
  const [projectId, setProjectId] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [description, setDescription] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const resetForm = () => {
    setShowForm(false);
    setError(null);
    setAmount("");
    setDescription("");
    setReceipt(null);
  };

  const handleSubmit = () => {
    setError(null);
    setSuccess(null);

    if (!expenseType || !amount || !currencyId || !expenseDate) {
      setError("Please fill all required fields.");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }

    startTransition(async () => {
      const result = await submitExpense({
        employeeId,
        projectId: projectId || null,
        expenseDate,
        expenseType,
        amount: parsedAmount,
        currencyId,
        description: description || undefined,
      });

      if (result.success) {
        setSuccess("Expense submitted successfully.");
        resetForm();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(result.error || "Failed to submit expense.");
      }
    });
  };

  const selectedCurrency = currencies.find((c) => c.id === currencyId);

  const totalPending = expenses
    .filter((e) => e.status === "PENDING")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalApproved = expenses
    .filter((e) => e.status === "APPROVED")
    .reduce((sum, e) => sum + e.amount, 0);

  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {(success || error) && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2.5 rounded-xl border p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-200",
            success
              ? "border-success/30 bg-success/8 text-success"
              : "border-destructive/30 bg-destructive/8 text-destructive"
          )}
        >
          {success ? (
            <CircleCheck className="size-4 shrink-0" />
          ) : (
            <AlertCircle className="size-4 shrink-0" />
          )}
          {success || error}
        </div>
      )}

      {/* Summary + submit action */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 100% 0%, color-mix(in oklch, var(--primary), transparent 90%), transparent 60%)",
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid flex-1 grid-cols-3 gap-3">
            <StatTile label="Total" value={expenses.length} icon={Receipt} />
            <StatTile
              label="Pending"
              value={`${selectedCurrency?.symbol || "₹"}${totalPending.toLocaleString()}`}
              accent={totalPending > 0 ? "text-warning" : undefined}
              icon={Clock}
            />
            <StatTile
              label="Approved"
              value={`${selectedCurrency?.symbol || "₹"}${totalApproved.toLocaleString()}`}
              accent="text-success"
              icon={CheckCircle2}
            />
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30"
            >
              <Plus className="size-4" />
              Submit expense
            </button>
          )}
        </div>
      </section>

      {/* Submit form */}
      {showForm && (
        <section className="rounded-3xl border border-border bg-card p-6 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              <Wallet className="size-4 text-primary" />
              New Expense
            </h3>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close form"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className={labelCls}>
                Expense type <span className="text-destructive">*</span>
              </span>
              <select
                value={expenseType}
                onChange={(e) => setExpenseType(e.target.value)}
                className={fieldCls}
              >
                {EXPENSE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className={labelCls}>
                Date <span className="text-destructive">*</span>
              </span>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className={cn(fieldCls, "dark:[color-scheme:dark]")}
              />
            </label>

            <label>
              <span className={labelCls}>
                Amount <span className="text-destructive">*</span>
              </span>
              <div className="flex gap-2">
                <select
                  value={currencyId}
                  onChange={(e) => setCurrencyId(e.target.value)}
                  className={cn(fieldCls, "w-24 shrink-0 px-2")}
                >
                  {currencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.symbol} {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className={cn(fieldCls, "flex-1 tabular-nums")}
                />
              </div>
            </label>

            <label>
              <span className={labelCls}>Project (optional)</span>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={fieldCls}
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-2">
              <span className={labelCls}>Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of the expense"
                className={cn(fieldCls, "placeholder:text-muted-foreground/50")}
              />
            </label>

            <div className="sm:col-span-2">
              <span className={labelCls}>Receipt</span>
              {receipt ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                    <FileText className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{receipt}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    aria-label="Remove receipt"
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border py-6 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary">
                  <Upload className="size-4" />
                  <span className="text-xs font-medium">
                    Click to upload receipt
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setReceipt(file.name);
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:shadow-md hover:shadow-primary/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              <Send className="size-3.5" />
              {isPending ? "Submitting…" : "Submit"}
            </button>
          </div>
        </section>
      )}

      {/* History */}
      <section
        className="wp-rise rounded-3xl border border-border bg-card p-6"
        style={{ animationDelay: "160ms" }}
      >
        <h3 className="mb-4 flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          <ReceiptText className="size-4 text-primary" />
          Expense History
        </h3>

        {expenses.length === 0 ? (
          <div className="flex flex-col items-center py-9 text-center">
            <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Receipt className="size-6" />
            </span>
            <p className="text-sm font-medium text-foreground">
              No expenses submitted yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your submitted expenses will appear here.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {expenses.map((expense) => {
              const meta = statusMeta(expense.status);
              const Icon = meta.icon;
              return (
                <li
                  key={expense.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border border-l-2 border-border bg-card/40 p-4 transition-colors hover:bg-accent/30 sm:flex-row sm:items-center sm:justify-between",
                    meta.accent
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {expense.expenseType}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-clock text-[0.54rem] font-bold uppercase tracking-[0.1em]",
                          meta.cls
                        )}
                      >
                        <Icon className="size-3" />
                        {expense.status}
                      </span>
                    </div>
                    <p className="mt-1 font-clock text-xs tabular-nums text-muted-foreground">
                      {fmt(expense.expenseDate)}
                      {expense.projectName !== "N/A" && (
                        <>
                          <span className="px-1.5 text-muted-foreground/40">
                            ·
                          </span>
                          {expense.projectName}
                        </>
                      )}
                    </p>
                    {expense.description && (
                      <p className="mt-1 text-xs text-muted-foreground/80">
                        {expense.description}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-clock text-lg font-semibold tabular-nums text-foreground">
                      {expense.currency}
                      {expense.amount.toLocaleString()}
                    </span>
                    <p className="text-[10px] text-muted-foreground">
                      {expense.currencyCode}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
