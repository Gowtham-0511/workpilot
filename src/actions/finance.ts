"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  ApprovalStatus,
  ExpenseStatus,
  InvoiceStatus,
  TimesheetStatus,
} from "../generated/prisma";
import { z } from "zod";

// Helper to convert Prisma decimals to numbers for client safety
function serializeDecimal(val: any): number {
  if (!val) return 0;
  return Number(val);
}

export async function getFinanceDashboardData() {
  try {
    // 1. Pending Invoices (DRAFT or GENERATED status)
    const pendingInvoicesCount = await prisma.invoice.count({
      where: {
        status: { in: [InvoiceStatus.DRAFT, InvoiceStatus.GENERATED] },
        isActive: true,
      },
    });

    // 2. Invoices Generated (Total invoices count)
    const invoicesGeneratedCount = await prisma.invoice.count({
      where: {
        isActive: true,
      },
    });

    // 3. Outstanding Payments (SENT status invoices)
    const outstandingInvoices = await prisma.invoice.findMany({
      where: {
        status: InvoiceStatus.SENT,
        isActive: true,
      },
      select: {
        totalAmount: true,
      },
    });
    const outstandingPaymentsCount = outstandingInvoices.length;
    const outstandingAmount = outstandingInvoices.reduce(
      (sum, inv) => sum + serializeDecimal(inv.totalAmount),
      0
    );

    // 4. Paid Invoices Count and Revenue
    const paidInvoices = await prisma.invoice.findMany({
      where: {
        status: InvoiceStatus.PAID,
        isActive: true,
      },
      select: {
        totalAmount: true,
      },
    });
    const paidInvoicesCount = paidInvoices.length;
    const totalRevenue = paidInvoices.reduce(
      (sum, inv) => sum + serializeDecimal(inv.totalAmount),
      0
    );

    // 5. Expenses Pending (PENDING status)
    const expensesPendingCount = await prisma.expense.count({
      where: {
        status: ExpenseStatus.PENDING,
        isActive: true,
      },
    });

    // 6. Billable vs Non-Billable Hours
    // Get all approved timesheet entries
    const approvedEntries = await prisma.timesheetEntry.findMany({
      where: {
        approvalStatus: ApprovalStatus.APPROVED,
        isActive: true,
      },
      include: {
        projectActivity: true,
        activityType: true,
      },
    });

    let billableHours = 0;
    let nonBillableHours = 0;
    approvedEntries.forEach((entry) => {
      const hours = serializeDecimal(entry.hours);
      const isBillable = entry.projectActivity?.billingType === "BILLABLE" || entry.activityType?.billingType === "BILLABLE";
      if (isBillable) {
        billableHours += hours;
      } else {
        nonBillableHours += hours;
      }
    });

    // 7. Currency Distribution (group paid invoices by currency)
    const invoicesByCurrency = await prisma.invoice.findMany({
      where: {
        status: InvoiceStatus.PAID,
        isActive: true,
      },
      include: {
        currency: true,
      },
    });
    const currencyMap: Record<string, number> = {};
    invoicesByCurrency.forEach((inv) => {
      const code = inv.currency.code;
      currencyMap[code] = (currencyMap[code] || 0) + serializeDecimal(inv.totalAmount);
    });
    const currencyDistribution = Object.entries(currencyMap).map(([code, amount]) => ({
      code,
      amount,
    }));

    return {
      success: true,
      data: {
        pendingInvoicesCount,
        invoicesGeneratedCount,
        outstandingPaymentsCount,
        outstandingAmount,
        paidInvoicesCount,
        totalRevenue,
        expensesPendingCount,
        billableHours,
        nonBillableHours,
        currencyDistribution,
      },
    };
  } catch (error: any) {
    console.error("Error fetching finance dashboard:", error);
    return { success: false, error: error.message || "Failed to load dashboard data" };
  }
}

export async function getUninvoicedBilling() {
  try {
    // We want approved TimesheetEntries with a project, which do NOT have any InvoiceItem.
    const uninvoicedEntries = await prisma.timesheetEntry.findMany({
      where: {
        approvalStatus: ApprovalStatus.APPROVED,
        isActive: true,
        projectId: { not: null },
        invoiceItems: {
          none: {},
        },
      },
      include: {
        day: {
          include: {
            timesheet: {
              include: {
                employee: {
                  include: {
                    projectMembers: {
                      include: {
                        projectRole: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        project: {
          include: {
            client: true,
          },
        },
      },
    });

    // Let's group entries by Client, Project, and Week (starting Monday / Sunday)
    // To make it robust, we group by clientId, projectId, and weekStart date string.
    const groupedBillingMap: Record<string, {
      clientId: string;
      clientName: string;
      projectId: string;
      projectName: string;
      weekStart: string;
      billableHours: number;
      hourlyRate: number;
      totalAmount: number;
      currencyCode: string;
      currencyId: string;
      entries: any[];
    }> = {};

    // Load active billing rates to calculate rate
    const billingRates = await prisma.billingRate.findMany({
      where: { isActive: true },
      include: { currency: true },
    });

    for (const entry of uninvoicedEntries) {
      if (!entry.project) continue;
      const client = entry.project.client;
      const weekStart = entry.day.timesheet.weekStart;
      const weekStartStr = weekStart.toISOString().split("T")[0];
      const employee = entry.day.timesheet.employee;

      const key = `${client.id}_${entry.project.id}_${weekStartStr}`;

      // Get project role for the user
      const memberRecord = employee.projectMembers.find(
        (m) => m.projectId === entry.projectId
      );
      const roleId = memberRecord?.projectRoleId || "";

      // Find rate
      const rateRecord = billingRates.find(
        (r) => r.projectId === entry.projectId && r.projectRoleId === roleId
      );
      const hourlyRate = rateRecord ? serializeDecimal(rateRecord.hourlyRate) : 120; // fallback to $120
      const currencyId = rateRecord?.currencyId || client.countryId; // fallback currency
      const currency = rateRecord?.currency?.code || client.currency || "USD";

      const hours = serializeDecimal(entry.hours);
      const amount = hours * hourlyRate;

      if (!groupedBillingMap[key]) {
        groupedBillingMap[key] = {
          clientId: client.id,
          clientName: client.name,
          projectId: entry.project.id,
          projectName: entry.project.name,
          weekStart: weekStartStr,
          billableHours: 0,
          hourlyRate,
          totalAmount: 0,
          currencyCode: currency,
          currencyId: rateRecord?.currencyId || "",
          entries: [],
        };
      }

      groupedBillingMap[key].billableHours += hours;
      groupedBillingMap[key].totalAmount += amount;
      // Keep track of timesheet entry IDs to generate InvoiceItems later
      groupedBillingMap[key].entries.push({
        id: entry.id,
        employeeId: employee.id,
        employeeName: employee.displayName,
        hours,
        rate: hourlyRate,
        amount,
      });
    }

    // Ensure we fetch valid CurrencyId for the final response if missing
    const defaultCurrency = await prisma.currency.findFirst({
      where: { isActive: true },
    });

    const billingData = Object.values(groupedBillingMap).map((item) => {
      if (!item.currencyId) {
        item.currencyId = defaultCurrency?.id || "";
      }
      return item;
    });

    return {
      success: true,
      data: billingData,
    };
  } catch (error: any) {
    console.error("Error fetching billing:", error);
    return { success: false, error: error.message || "Failed to load billing data" };
  }
}

export async function generateInvoice(
  clientId: string,
  projectId: string,
  weekStartStr: string,
  currencyId: string,
  items: {
    timesheetEntryId: string;
    employeeId: string;
    hours: number;
    rate: number;
    amount: number;
  }[]
) {
  try {
    if (!currencyId) {
      const defaultCurr = await prisma.currency.findFirst({ where: { isActive: true } });
      currencyId = defaultCurr?.id || "";
      if (!currencyId) throw new Error("No active currency found in the system");
    }

    // Generate unique invoice number
    const count = await prisma.invoice.count();
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    const invoice = await prisma.invoice.create({
      data: {
        clientId,
        projectId,
        invoiceNumber,
        invoiceDate: new Date(),
        currencyId,
        totalAmount,
        status: InvoiceStatus.DRAFT,
        items: {
          create: items.map((item) => ({
            employeeId: item.employeeId,
            timesheetEntryId: item.timesheetEntryId,
            hours: item.hours,
            rate: item.rate,
            amount: item.amount,
          })),
        },
      },
      include: {
        client: true,
        project: true,
        currency: true,
      },
    });

    revalidatePath("/dashboard/finance/billing");
    revalidatePath("/dashboard/finance/invoices");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      data: {
        ...invoice,
        totalAmount: serializeDecimal(invoice.totalAmount),
        currency: {
          ...invoice.currency,
          exchangeRate: serializeDecimal(invoice.currency.exchangeRate),
        },
      },
    };
  } catch (error: any) {
    console.error("Error generating invoice:", error);
    return { success: false, error: error.message || "Failed to generate invoice" };
  }
}

export async function getInvoices() {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { isActive: true },
      include: {
        client: true,
        project: true,
        currency: true,
        items: {
          include: {
            employee: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const serialized = invoices.map((inv) => ({
      ...inv,
      totalAmount: serializeDecimal(inv.totalAmount),
      currency: {
        ...inv.currency,
        exchangeRate: serializeDecimal(inv.currency.exchangeRate),
      },
      items: inv.items.map((item) => ({
        ...item,
        hours: serializeDecimal(item.hours),
        rate: serializeDecimal(item.rate),
        amount: serializeDecimal(item.amount),
      })),
    }));

    return {
      success: true,
      data: serialized,
    };
  } catch (error: any) {
    console.error("Error fetching invoices:", error);
    return { success: false, error: error.message || "Failed to load invoices" };
  }
}

export async function updateInvoiceStatus(id: string, status: InvoiceStatus) {
  try {
    const invoice = await prisma.invoice.update({
      where: { id },
      data: { status },
    });

    revalidatePath("/dashboard/finance/invoices");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      data: {
        ...invoice,
        totalAmount: serializeDecimal(invoice.totalAmount),
      },
    };
  } catch (error: any) {
    console.error("Error updating invoice status:", error);
    return { success: false, error: error.message || "Failed to update invoice status" };
  }
}

export async function getExpenses() {
  try {
    const expenses = await prisma.expense.findMany({
      where: { isActive: true },
      include: {
        employee: true,
        project: true,
        currency: true,
      },
      orderBy: {
        expenseDate: "desc",
      },
    });

    const serialized = expenses.map((exp) => ({
      ...exp,
      amount: serializeDecimal(exp.amount),
      currency: {
        ...exp.currency,
        exchangeRate: serializeDecimal(exp.currency.exchangeRate),
      },
    }));

    return {
      success: true,
      data: serialized,
    };
  } catch (error: any) {
    console.error("Error fetching expenses:", error);
    return { success: false, error: error.message || "Failed to load expenses" };
  }
}

export async function approveRejectExpense(id: string, status: ExpenseStatus) {
  try {
    const expense = await prisma.expense.update({
      where: { id },
      data: { status },
    });

    revalidatePath("/dashboard/finance/expenses");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      data: {
        ...expense,
        amount: serializeDecimal(expense.amount),
      },
    };
  } catch (error: any) {
    console.error("Error approving/rejecting expense:", error);
    return { success: false, error: error.message || "Failed to update expense status" };
  }
}

export async function getExchangeRates() {
  try {
    const currencies = await prisma.currency.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    });

    const serialized = currencies.map((curr) => ({
      ...curr,
      exchangeRate: serializeDecimal(curr.exchangeRate),
    }));

    return {
      success: true,
      data: serialized,
    };
  } catch (error: any) {
    console.error("Error fetching exchange rates:", error);
    return { success: false, error: error.message || "Failed to load exchange rates" };
  }
}

export async function updateExchangeRate(id: string, rate: number) {
  try {
    const currency = await prisma.currency.update({
      where: { id },
      data: { exchangeRate: rate },
    });

    revalidatePath("/dashboard/finance/exchange-rates");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      data: {
        ...currency,
        exchangeRate: serializeDecimal(currency.exchangeRate),
      },
    };
  } catch (error: any) {
    console.error("Error updating exchange rate:", error);
    return { success: false, error: error.message || "Failed to update exchange rate" };
  }
}

export async function getRevenueData() {
  try {
    // Revenue totals by Client, Project, Country, Month
    const paidInvoices = await prisma.invoice.findMany({
      where: {
        status: InvoiceStatus.PAID,
        isActive: true,
      },
      include: {
        client: {
          include: {
            country: true,
          },
        },
        project: true,
        currency: true,
      },
    });

    // Grouping calculations
    const clientRevenue: Record<string, { name: string; value: number }> = {};
    const projectRevenue: Record<string, { name: string; value: number }> = {};
    const countryRevenue: Record<string, { name: string; value: number }> = {};
    const monthRevenue: Record<string, { name: string; value: number }> = {};

    paidInvoices.forEach((inv) => {
      const amount = serializeDecimal(inv.totalAmount);

      // Client Grouping
      const clientName = inv.client.name;
      clientRevenue[clientName] = {
        name: clientName,
        value: (clientRevenue[clientName]?.value || 0) + amount,
      };

      // Project Grouping
      const projectName = inv.project.name;
      projectRevenue[projectName] = {
        name: projectName,
        value: (projectRevenue[projectName]?.value || 0) + amount,
      };

      // Country Grouping
      const countryName = inv.client.country.name;
      countryRevenue[countryName] = {
        name: countryName,
        value: (countryRevenue[countryName]?.value || 0) + amount,
      };

      // Month Grouping (e.g. "Jun 2026")
      const date = new Date(inv.invoiceDate);
      const monthStr = date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
      monthRevenue[monthStr] = {
        name: monthStr,
        value: (monthRevenue[monthStr]?.value || 0) + amount,
      };
    });

    return {
      success: true,
      data: {
        clientRevenue: Object.values(clientRevenue),
        projectRevenue: Object.values(projectRevenue),
        countryRevenue: Object.values(countryRevenue),
        monthRevenue: Object.values(monthRevenue),
      },
    };
  } catch (error: any) {
    console.error("Error fetching revenue data:", error);
    return { success: false, error: error.message || "Failed to load revenue data" };
  }
}

export async function getFinanceReportData() {
  try {
    const [invoices, expenses, timesheetEntries] = await Promise.all([
      prisma.invoice.findMany({
        where: { isActive: true },
        include: { client: true, project: true, currency: true },
      }),
      prisma.expense.findMany({
        where: { isActive: true },
        include: { employee: true, project: true, currency: true },
      }),
      prisma.timesheetEntry.findMany({
        where: { approvalStatus: ApprovalStatus.APPROVED, isActive: true },
        include: {
          projectActivity: true,
          activityType: true,
          day: {
            include: {
              timesheet: {
                include: { employee: true },
              },
            },
          },
          project: true,
        },
      }),
    ]);

    // Monthly invoices summary
    const monthlyRevenue = invoices
      .filter((inv) => inv.status === InvoiceStatus.PAID)
      .map((inv) => ({
        invoiceNumber: inv.invoiceNumber,
        client: inv.client.name,
        project: inv.project.name,
        date: inv.invoiceDate.toISOString().split("T")[0],
        amount: serializeDecimal(inv.totalAmount),
        currency: inv.currency.code,
      }));

    // Client Outstanding Summary
    const clientOutstanding: Record<string, { client: string; billed: number; outstanding: number; avgPaymentDays: number }> = {};
    invoices.forEach((inv) => {
      const clientName = inv.client.name;
      if (!clientOutstanding[clientName]) {
        clientOutstanding[clientName] = { client: clientName, billed: 0, outstanding: 0, avgPaymentDays: 28 };
      }
      const amt = serializeDecimal(inv.totalAmount);
      if (inv.status === InvoiceStatus.PAID) {
        clientOutstanding[clientName].billed += amt;
      } else {
        clientOutstanding[clientName].outstanding += amt;
      }
    });

    // Employee billable summary
    const employeeHours: Record<string, { employee: string; billable: number; nonBillable: number }> = {};
    timesheetEntries.forEach((entry) => {
      const empName = entry.day.timesheet.employee.displayName;
      if (!employeeHours[empName]) {
        employeeHours[empName] = { employee: empName, billable: 0, nonBillable: 0 };
      }
      const hrs = serializeDecimal(entry.hours);
      const isBillable = entry.projectActivity?.billingType === "BILLABLE" || entry.activityType?.billingType === "BILLABLE";
      if (isBillable) {
        employeeHours[empName].billable += hrs;
      } else {
        employeeHours[empName].nonBillable += hrs;
      }
    });

    // Expenses summary
    const expenseList = expenses.map((exp) => ({
      employee: exp.employee.displayName,
      project: exp.project?.name || "N/A",
      type: exp.expenseType,
      amount: serializeDecimal(exp.amount),
      currency: exp.currency.code,
      date: exp.expenseDate.toISOString().split("T")[0],
      status: exp.status,
    }));

    return {
      success: true,
      data: {
        monthlyRevenue,
        clientOutstanding: Object.values(clientOutstanding),
        employeeHours: Object.values(employeeHours),
        expenses: expenseList,
      },
    };
  } catch (error: any) {
    console.error("Error fetching report data:", error);
    return { success: false, error: error.message || "Failed to load report data" };
  }
}
