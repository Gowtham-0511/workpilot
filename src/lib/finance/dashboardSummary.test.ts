import assert from "node:assert/strict";
import test from "node:test";
import { summarizeFinanceDashboard } from "./dashboardSummary";

test("summarizes grouped invoice, hour and currency totals into dashboard figures", () => {
  const summary = summarizeFinanceDashboard({
    invoicesByStatus: [
      { status: "DRAFT", count: 2, amount: 100 },
      { status: "GENERATED", count: 1, amount: 50 },
      { status: "SENT", count: 3, amount: 900 },
      { status: "PAID", count: 4, amount: 1200 },
    ],
    hoursByBillingType: [
      { billingType: "BILLABLE", hours: 120.5 },
      { billingType: "NON_BILLABLE", hours: 30 },
    ],
    paidByCurrency: [
      { currencyId: "inr", amount: 1000 },
      { currencyId: "usd", amount: 200 },
    ],
    currencyCodes: new Map([["inr", "INR"], ["usd", "USD"]]),
    expensesPendingCount: 5,
  });

  assert.deepEqual(summary, {
    pendingInvoicesCount: 3,
    invoicesGeneratedCount: 10,
    outstandingPaymentsCount: 3,
    outstandingAmount: 900,
    paidInvoicesCount: 4,
    totalRevenue: 1200,
    expensesPendingCount: 5,
    billableHours: 120.5,
    nonBillableHours: 30,
    currencyDistribution: [{ code: "INR", amount: 1000 }, { code: "USD", amount: 200 }],
  });
});

test("an empty database gives zero totals rather than failing", () => {
  const summary = summarizeFinanceDashboard({
    invoicesByStatus: [], hoursByBillingType: [], paidByCurrency: [], currencyCodes: new Map(), expensesPendingCount: 0,
  });
  assert.equal(summary.totalRevenue, 0);
  assert.equal(summary.billableHours, 0);
  assert.deepEqual(summary.currencyDistribution, []);
});
