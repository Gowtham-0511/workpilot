/** Database-side totals for the finance dashboard, already grouped by the query. */
export interface FinanceDashboardTotals {
  invoicesByStatus: { status: string; count: number; amount: number }[];
  hoursByBillingType: { billingType: string; hours: number }[];
  paidByCurrency: { currencyId: string; amount: number }[];
  currencyCodes: Map<string, string>;
  expensesPendingCount: number;
}

export interface FinanceDashboardSummary {
  pendingInvoicesCount: number;
  invoicesGeneratedCount: number;
  outstandingPaymentsCount: number;
  outstandingAmount: number;
  paidInvoicesCount: number;
  totalRevenue: number;
  expensesPendingCount: number;
  billableHours: number;
  nonBillableHours: number;
  currencyDistribution: { code: string; amount: number }[];
}

/** Turns grouped totals into the dashboard figures. Pure, so it is unit tested. */
export function summarizeFinanceDashboard(totals: FinanceDashboardTotals): FinanceDashboardSummary {
  const invoices = (statuses: string[]) => totals.invoicesByStatus.filter((group) => statuses.includes(group.status));
  const count = (statuses: string[]) => invoices(statuses).reduce((sum, group) => sum + group.count, 0);
  const amount = (statuses: string[]) => invoices(statuses).reduce((sum, group) => sum + group.amount, 0);

  const currencyTotals = new Map<string, number>();
  for (const group of totals.paidByCurrency) {
    const code = totals.currencyCodes.get(group.currencyId) ?? group.currencyId;
    currencyTotals.set(code, (currencyTotals.get(code) ?? 0) + group.amount);
  }

  return {
    pendingInvoicesCount: count(["DRAFT", "GENERATED"]),
    invoicesGeneratedCount: totals.invoicesByStatus.reduce((sum, group) => sum + group.count, 0),
    outstandingPaymentsCount: count(["SENT"]),
    outstandingAmount: amount(["SENT"]),
    paidInvoicesCount: count(["PAID"]),
    totalRevenue: amount(["PAID"]),
    expensesPendingCount: totals.expensesPendingCount,
    billableHours: totals.hoursByBillingType
      .filter((group) => group.billingType === "BILLABLE")
      .reduce((sum, group) => sum + group.hours, 0),
    nonBillableHours: totals.hoursByBillingType
      .filter((group) => group.billingType !== "BILLABLE")
      .reduce((sum, group) => sum + group.hours, 0),
    currencyDistribution: Array.from(currencyTotals, ([code, total]) => ({ code, amount: total })),
  };
}
