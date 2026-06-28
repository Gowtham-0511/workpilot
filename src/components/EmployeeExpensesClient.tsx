"use client";

import React, { useState, useTransition } from "react";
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
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [description, setDescription] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = () => {
    setError(null);
    setSuccess(null);

    if (!expenseType || !amount || !currencyId || !expenseDate) {
      setError("Please fill all required fields");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Amount must be greater than 0");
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
        setSuccess("Expense submitted successfully!");
        setShowForm(false);
        setAmount("");
        setDescription("");
        setReceipt(null);
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(result.error || "Failed to submit expense");
      }
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING": return { className: "bg-amber-900/30 text-amber-400", icon: <Clock className="h-3 w-3" /> };
      case "APPROVED": return { className: "bg-emerald-900/30 text-emerald-400", icon: <CheckCircle2 className="h-3 w-3" /> };
      case "REJECTED": return { className: "bg-rose-900/30 text-rose-400", icon: <XCircle className="h-3 w-3" /> };
      default: return { className: "bg-slate-800 text-slate-400", icon: null };
    }
  };

  const selectedCurrency = currencies.find((c) => c.id === currencyId);

  // Group expenses by month for display
  const totalPending = expenses.filter((e) => e.status === "PENDING").reduce((sum, e) => sum + e.amount, 0);
  const totalApproved = expenses.filter((e) => e.status === "APPROVED").reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-6">
      {/* Messages */}
      {success && (
        <div className="p-3 rounded-xl border border-emerald-900/40 bg-emerald-950/20 text-sm text-emerald-400 animate-in fade-in duration-200">
          ✅ {success}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl border border-rose-900/40 bg-rose-950/20 text-sm text-rose-400 animate-in fade-in duration-200">
          ❌ {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-5 backdrop-blur-md">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Total Expenses</p>
          <p className="text-2xl font-bold text-white mt-1">{expenses.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-5 backdrop-blur-md">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Pending</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {selectedCurrency?.symbol || "₹"}{totalPending.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-5 backdrop-blur-md">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Approved</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {selectedCurrency?.symbol || "₹"}{totalApproved.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Submit Expense Button / Form */}
      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-sm font-semibold hover:from-emerald-500 hover:to-teal-400 shadow-md shadow-emerald-500/20 transition-all"
        >
          <Plus className="h-4 w-4" />
          Submit Expense
        </button>
      ) : (
        <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-6 backdrop-blur-md animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">New Expense</h3>
            <button
              onClick={() => { setShowForm(false); setError(null); }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-900 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Expense Type *</label>
              <select
                value={expenseType}
                onChange={(e) => setExpenseType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                {EXPENSE_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Date *</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Amount *</label>
              <div className="flex gap-2">
                <select
                  value={currencyId}
                  onChange={(e) => setCurrencyId(e.target.value)}
                  className="w-24 px-2 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  {currencies.map((c) => (
                    <option key={c.id} value={c.id}>{c.symbol} {c.code}</option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 px-3 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Project (Optional)</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of the expense"
                className="w-full px-3 py-2 text-sm bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] text-slate-600 uppercase tracking-wider block mb-1">Receipt</label>
              <label className="flex items-center justify-center gap-2 py-6 border-2 border-dashed border-slate-800 rounded-lg text-slate-500 hover:border-emerald-800 hover:text-emerald-400 cursor-pointer transition-colors">
                <Upload className="h-4 w-4" />
                <span className="text-xs font-medium">
                  {receipt || "Click to upload receipt"}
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
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-5">
            <button
              onClick={() => { setShowForm(false); setError(null); }}
              className="px-4 py-2 text-sm font-medium text-slate-400 border border-slate-800 rounded-lg hover:bg-slate-900 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isPending}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              {isPending ? "Submitting..." : "Submit"}
            </button>
          </div>
        </div>
      )}

      {/* Expense History */}
      <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-6 backdrop-blur-md">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">Expense History</h3>
        {expenses.length === 0 ? (
          <div className="text-center py-8">
            <Receipt className="h-10 w-10 text-slate-700 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No expenses submitted yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {expenses.map((expense) => {
              const badge = getStatusBadge(expense.status);
              return (
                <div
                  key={expense.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-4 rounded-xl border border-slate-900/60 hover:border-slate-800 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white">{expense.expenseType}</span>
                      <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${badge.className}`}>
                        {badge.icon} {expense.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span>
                        {new Date(expense.expenseDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      {expense.projectName !== "N/A" && (
                        <span>· {expense.projectName}</span>
                      )}
                      {expense.description && (
                        <span>· {expense.description}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold text-white">
                      {expense.currency}{expense.amount.toLocaleString()}
                    </span>
                    <p className="text-[10px] text-slate-600">{expense.currencyCode}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
