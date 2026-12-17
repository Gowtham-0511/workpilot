import { prisma } from "../prisma";
import { ApprovalStatus, ExpenseStatus, InvoiceStatus } from "../../generated/prisma";
import type { FinanceDashboardTotals } from "./dashboardSummary";

/**
 * Reads the finance dashboard totals with grouped queries run together, so the
 * database returns a handful of rows instead of every invoice and approved entry.
 */
export async function readFinanceDashboardTotals(): Promise<FinanceDashboardTotals> {
  const [invoiceGroups, hourGroups, currencyGroups, currencies, expensesPendingCount] = await Promise.all([
    prisma.invoice.groupBy({
      by: ["status"],
      where: { isActive: true },
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.timesheetEntry.groupBy({
      by: ["billingType"],
      where: { approvalStatus: ApprovalStatus.APPROVED, isActive: true },
      _sum: { hours: true },
    }),
    prisma.invoice.groupBy({
      by: ["currencyId"],
      where: { status: InvoiceStatus.PAID, isActive: true },
      _sum: { totalAmount: true },
    }),
    prisma.currency.findMany({ select: { id: true, code: true } }),
    prisma.expense.count({ where: { status: ExpenseStatus.PENDING, isActive: true } }),
  ]);

  return {
    invoicesByStatus: invoiceGroups.map((group) => ({
      status: group.status,
      count: group._count._all,
      amount: Number(group._sum.totalAmount ?? 0),
    })),
    hoursByBillingType: hourGroups.map((group) => ({
      billingType: group.billingType,
      hours: Number(group._sum.hours ?? 0),
    })),
    paidByCurrency: currencyGroups.map((group) => ({
      currencyId: group.currencyId,
      amount: Number(group._sum.totalAmount ?? 0),
    })),
    currencyCodes: new Map(currencies.map((currency) => [currency.id, currency.code])),
    expensesPendingCount,
  };
}
