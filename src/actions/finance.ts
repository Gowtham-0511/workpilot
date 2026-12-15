"use server";

import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { revalidatePath } from "next/cache";
import { assertNotSelfApproval } from "../lib/approvals/routing";
import { prisma } from "../lib/prisma";
import {
  ApprovalStatus,
  ExpenseStatus,
  InvoiceStatus,
  TimesheetStatus,
  BillingBehavior,
  BillingType,
} from "../generated/prisma";
import { z } from "zod";

// Helper to convert Prisma decimals to numbers for client safety
function serializeDecimal(val: any): number {
  if (!val) return 0;
  return Number(val);
}

// Timezone-safe local date formatter (YYYY-MM-DD)
function formatLocalDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getFinanceDashboardData() {
  try {
    await requireActionAccess("finance");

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
      },
    });

    let billableHours = 0;
    let nonBillableHours = 0;
    approvedEntries.forEach((entry) => {
      const hours = serializeDecimal(entry.hours);
      const isBillable = entry.billingType === "BILLABLE";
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

export type BillingCadence = "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";

export async function getUninvoicedBilling(
  cadence: BillingCadence = "WEEKLY",
  customStartDate?: string,
  customEndDate?: string
) {
  try {
    await requireActionAccess("finance");

    // We want submitted or approved TimesheetEntries with a billable project, which do NOT have any InvoiceItem.
    const uninvoicedEntries = await prisma.timesheetEntry.findMany({
      where: {
        approvalStatus: {
          in: [ApprovalStatus.PENDING, ApprovalStatus.APPROVED],
        },
        billingType: BillingType.BILLABLE,
        isActive: true,
        invoiceItems: {
          none: {},
        },
        day: {
          timesheet: {
            status: {
              in: [
                TimesheetStatus.SUBMITTED,
                TimesheetStatus.PARTIALLY_APPROVED,
                TimesheetStatus.APPROVED,
              ],
            },
          },
        },
        project: {
          isActive: true,
          billingModel: {
            behavior: { not: BillingBehavior.NON_BILLABLE },
          },
          client: {
            billingModel: {
              behavior: { not: BillingBehavior.NON_BILLABLE },
            },
          },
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

    // Let's group entries by Client, Project, and Cadence Period (Day, Week, Month, or Custom Date Range)
    const groupedBillingMap: Record<string, {
      clientId: string;
      clientName: string;
      projectId: string;
      projectName: string;
      periodKey: string;
      periodLabel: string;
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
      const weekStartStr = formatLocalDate(weekStart);
      const entryDate = entry.day.workDate;
      const entryDateObj = new Date(entryDate);
      const entryDateStr = formatLocalDate(entryDate);
      const employee = entry.day.timesheet.employee;

      // If custom date range is provided, filter entries strictly within [customStartDate, customEndDate]
      if (cadence === "CUSTOM") {
        if (customStartDate && entryDateStr < customStartDate) continue;
        if (customEndDate && entryDateStr > customEndDate) continue;
      }

      // Period determination
      let periodKey = weekStartStr;
      let periodLabel = weekStartStr;

      if (cadence === "DAILY") {
        periodKey = entryDateStr;
        periodLabel = entryDateObj.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      } else if (cadence === "MONTHLY") {
        // e.g. 2026-09
        const year = entryDateObj.getFullYear();
        const month = String(entryDateObj.getMonth() + 1).padStart(2, "0");
        periodKey = `${year}-${month}`;
        periodLabel = entryDateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      } else if (cadence === "CUSTOM") {
        const fromLabel = customStartDate || "Earliest";
        const toLabel = customEndDate || "Latest";
        periodKey = `${fromLabel}_to_${toLabel}`;
        periodLabel = `${fromLabel} – ${toLabel}`;
      } else {
        periodLabel = new Date(weekStart).toLocaleDateString("en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
      }

      const key = `${client.id}_${entry.project.id}_${periodKey}`;

      // Get project role for the user
      const memberRecord = employee.projectMembers.find(
        (m) => m.projectId === entry.projectId
      );
      const roleId = memberRecord?.projectRoleId;

      // Find date-effective rate:
      // Priority 1: Employee specific rate matching projectId, userId, and entry date within [effectiveFrom, effectiveTo]
      // Priority 2: Project role specific rate matching projectId, roleId, and entry date within [effectiveFrom, effectiveTo]
      const rateRecord =
        billingRates.find((r) => {
          if (r.projectId !== entry.projectId) return false;
          if (r.userId !== employee.id) return false;
          const fromStr = formatLocalDate(r.effectiveFrom);
          const toStr = r.effectiveTo ? formatLocalDate(r.effectiveTo) : null;
          return fromStr <= entryDateStr && (!toStr || toStr >= entryDateStr);
        }) ||
        (roleId
          ? billingRates.find((r) => {
              if (r.projectId !== entry.projectId) return false;
              if (r.projectRoleId !== roleId) return false;
              const fromStr = formatLocalDate(r.effectiveFrom);
              const toStr = r.effectiveTo ? formatLocalDate(r.effectiveTo) : null;
              return fromStr <= entryDateStr && (!toStr || toStr >= entryDateStr);
            })
          : null);

      // If no valid date-effective rate card covers this entry date, skip calculating this entry
      if (!rateRecord) {
        continue;
      }

      const hourlyRate = serializeDecimal(rateRecord.hourlyRate);
      const currencyId = rateRecord?.currencyId || client.countryId;
      const currency = rateRecord?.currency?.code || client.currency || "USD";

      const hours = serializeDecimal(entry.hours);
      if (hours <= 0) continue;
      const amount = hours * hourlyRate;

      if (!groupedBillingMap[key]) {
        groupedBillingMap[key] = {
          clientId: client.id,
          clientName: client.name,
          projectId: entry.project.id,
          projectName: entry.project.name,
          periodKey,
          periodLabel,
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
      // Calculate true weighted average rate across all member roles worked that week
      if (item.billableHours > 0) {
        item.hourlyRate = Math.round((item.totalAmount / item.billableHours) * 100) / 100;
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
    await requireActionAccess("finance");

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
    await requireActionAccess("finance");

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
    await requireActionAccess("finance");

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
    const auth = await requireActionAccess("finance");

    const expenses = await prisma.expense.findMany({
      where: { isActive: true, employeeId: { not: auth.id } },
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
    const auth = await requireActionAccess("finance");

    const existing = await prisma.expense.findUnique({
      where: { id },
      select: { id: true, employeeId: true },
    });
    if (!existing) {
      return { success: false, error: "Expense not found" };
    }
    assertNotSelfApproval(existing.employeeId, auth.id);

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
    await requireActionAccess("finance");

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
    await requireActionAccess("finance");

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

export async function getBillingRates() {
  try {
    await requireActionAccess("finance");

    const rates = await prisma.billingRate.findMany({
      include: {
        project: {
          include: {
            client: true,
          },
        },
        projectRole: true,
        user: true,
        currency: true,
      },
      orderBy: [
        { project: { name: "asc" } },
        { effectiveFrom: "desc" },
      ],
    });

    const serialized = rates.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      projectName: r.project.name,
      projectCode: r.project.projectCode,
      clientName: r.project.client.name,
      userId: r.userId || null,
      userName: r.user ? r.user.displayName : null,
      userEmail: r.user ? r.user.email : null,
      projectRoleId: r.projectRoleId || null,
      projectRoleName: r.projectRole ? r.projectRole.name : null,
      currencyId: r.currencyId,
      currencyCode: r.currency.code,
      currencySymbol: r.currency.symbol,
      hourlyRate: serializeDecimal(r.hourlyRate),
      effectiveFrom: formatLocalDate(r.effectiveFrom),
      effectiveTo: r.effectiveTo ? formatLocalDate(r.effectiveTo) : null,
      isActive: r.isActive,
    }));

    return {
      success: true,
      data: serialized,
    };
  } catch (error: any) {
    console.error("Error fetching billing rates:", error);
    return { success: false, error: error.message || "Failed to load billing rates" };
  }
}

export async function upsertBillingRate(data: {
  id?: string;
  projectId: string;
  userId?: string | null;
  projectRoleId?: string | null;
  currencyId: string;
  hourlyRate: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive?: boolean;
}) {
  try {
    await requireActionAccess("finance");

    if (!data.projectId || !data.currencyId) {
      return { success: false, error: "Project and Currency are required." };
    }
    if (!data.userId && !data.projectRoleId) {
      return { success: false, error: "Please select an employee or a project role." };
    }
    if (isNaN(data.hourlyRate) || data.hourlyRate <= 0) {
      return { success: false, error: "Hourly rate must be a positive number." };
    }
    if (!data.effectiveFrom) {
      return { success: false, error: "Effective start date is required." };
    }

    const effectiveFrom = new Date(data.effectiveFrom);
    const effectiveTo = data.effectiveTo ? new Date(data.effectiveTo) : null;

    if (effectiveTo && effectiveTo < effectiveFrom) {
      return { success: false, error: "Effective end date cannot be earlier than start date." };
    }

    let rate;
    if (data.id) {
      rate = await prisma.billingRate.update({
        where: { id: data.id },
        data: {
          projectId: data.projectId,
          userId: data.userId || null,
          projectRoleId: data.projectRoleId || null,
          currencyId: data.currencyId,
          hourlyRate: data.hourlyRate,
          effectiveFrom,
          effectiveTo,
          isActive: data.isActive ?? true,
        },
      });
    } else {
      rate = await prisma.billingRate.create({
        data: {
          projectId: data.projectId,
          userId: data.userId || null,
          projectRoleId: data.projectRoleId || null,
          currencyId: data.currencyId,
          hourlyRate: data.hourlyRate,
          effectiveFrom,
          effectiveTo,
          isActive: data.isActive ?? true,
        },
      });
    }

    revalidatePath("/dashboard/finance/billing-rates");
    revalidatePath("/dashboard/finance/billing");
    revalidatePath("/dashboard/finance/projects");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      data: {
        ...rate,
        hourlyRate: serializeDecimal(rate.hourlyRate),
      },
    };
  } catch (error: any) {
    console.error("Error saving billing rate:", error);
    return { success: false, error: error.message || "Failed to save billing rate" };
  }
}

export async function toggleBillingRateStatus(id: string, isActive: boolean) {
  try {
    await requireActionAccess("finance");

    const rate = await prisma.billingRate.update({
      where: { id },
      data: { isActive },
    });

    revalidatePath("/dashboard/finance/billing-rates");
    revalidatePath("/dashboard/finance/billing");
    revalidatePath("/dashboard/finance/projects");

    return {
      success: true,
      data: {
        ...rate,
        hourlyRate: serializeDecimal(rate.hourlyRate),
      },
    };
  } catch (error: any) {
    console.error("Error toggling billing rate status:", error);
    return { success: false, error: error.message || "Failed to update status" };
  }
}

export async function getRevenueData() {
  try {
    await requireActionAccess("finance");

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
    await requireActionAccess("finance");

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
      const isBillable = entry.billingType === "BILLABLE";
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

export interface DayWiseTimesheetReportItem {
  id: string;
  workDate: string;
  dayName: string;
  employeeCode: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
  clientName: string;
  projectName: string;
  projectCode: string;
  activityName: string;
  categoryName: string;
  workLocation: string;
  shift: string;
  billingType: string;
  hours: number;
  description: string;
  approvalStatus: string;
  timesheetStatus: string;
  hourlyRate?: number;
  billableAmount?: number;
  currencyCode?: string;
}

export interface WeekWiseTimesheetReportItem {
  id: string;
  weekStart: string;
  weekEnd: string;
  periodLabel: string;
  employeeCode: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
  expectedHours: number;
  submittedHours: number;
  billableHours: number;
  nonBillableHours: number;
  status: string;
  submittedAt: string | null;
  projects: string[];
  totalBillableAmount: number;
  currencyCode: string;
}

export interface TimesheetReportsFilter {
  startDate?: string;
  endDate?: string;
  employeeId?: string;
  projectId?: string;
  clientId?: string;
  departmentId?: string;
  status?: string;
  billingType?: string;
}

export async function getTimesheetReportsData(filters?: TimesheetReportsFilter) {
  try {
    await requireActionAccess("finance");

    const whereEntry: any = {
      isActive: true,
    };

    if (filters?.billingType && filters.billingType !== "ALL") {
      whereEntry.billingType = filters.billingType;
    }

    if (filters?.status && filters.status !== "ALL") {
      whereEntry.approvalStatus = filters.status;
    }

    if (filters?.projectId && filters.projectId !== "ALL") {
      whereEntry.projectId = filters.projectId;
    }

    if (filters?.clientId && filters.clientId !== "ALL") {
      whereEntry.project = {
        clientId: filters.clientId,
      };
    }

    const whereDay: any = {
      isActive: true,
    };

    if (filters?.startDate || filters?.endDate) {
      whereDay.workDate = {};
      if (filters?.startDate) {
        whereDay.workDate.gte = new Date(filters.startDate);
      }
      if (filters?.endDate) {
        const to = new Date(filters.endDate);
        to.setHours(23, 59, 59, 999);
        whereDay.workDate.lte = to;
      }
    }

    whereEntry.day = whereDay;

    if (filters?.employeeId && filters.employeeId !== "ALL") {
      whereEntry.day.timesheet = {
        employeeId: filters.employeeId,
      };
    }

    if (filters?.departmentId && filters.departmentId !== "ALL") {
      whereEntry.day.timesheet = {
        ...(whereEntry.day.timesheet || {}),
        employee: {
          departmentId: filters.departmentId,
        },
      };
    }

    // Fetch entries with all rich relations
    const [entries, billingRates, filterOptions] = await Promise.all([
      prisma.timesheetEntry.findMany({
        where: whereEntry,
        include: {
          project: {
            include: {
              client: true,
            },
          },
          projectActivity: true,
          category: true,
          workLocation: true,
          shift: true,
          day: {
            include: {
              timesheet: {
                include: {
                  employee: {
                    include: {
                      department: true,
                      designation: true,
                      projectMembers: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          day: {
            workDate: "desc",
          },
        },
      }),
      prisma.billingRate.findMany({
        where: { isActive: true },
        include: { currency: true },
      }),
      Promise.all([
        prisma.user.findMany({
          where: { isActive: true },
          select: { id: true, displayName: true, employeeCode: true },
          orderBy: { displayName: "asc" },
        }),
        prisma.project.findMany({
          where: { isActive: true },
          select: { id: true, name: true, projectCode: true, clientId: true },
          orderBy: { name: "asc" },
        }),
        prisma.client.findMany({
          where: { isActive: true },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.department.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: "asc" },
        }),
      ]),
    ]);

    const [employeesList, projectsList, clientsList, departmentsList] = filterOptions;

    // Build Day-wise report items
    const dayWiseRows: DayWiseTimesheetReportItem[] = [];

    entries.forEach((e) => {
      const day = e.day;
      const ts = day.timesheet;
      const emp = ts.employee;
      const proj = e.project;
      const client = proj.client;
      const workDateStr = formatLocalDate(day.workDate);
      const hoursNum = serializeDecimal(e.hours);

      // Calculate date-effective rate
      const memberRecord = emp.projectMembers.find((m) => m.projectId === proj.id);
      const roleId = memberRecord?.projectRoleId;

      const rateRecord =
        billingRates.find((r) => {
          if (r.projectId !== proj.id || r.userId !== emp.id) return false;
          const fromStr = formatLocalDate(r.effectiveFrom);
          const toStr = r.effectiveTo ? formatLocalDate(r.effectiveTo) : null;
          return fromStr <= workDateStr && (!toStr || toStr >= workDateStr);
        }) ||
        (roleId
          ? billingRates.find((r) => {
              if (r.projectId !== proj.id || r.projectRoleId !== roleId) return false;
              const fromStr = formatLocalDate(r.effectiveFrom);
              const toStr = r.effectiveTo ? formatLocalDate(r.effectiveTo) : null;
              return fromStr <= workDateStr && (!toStr || toStr >= workDateStr);
            })
          : null);

      const rateNum = rateRecord ? serializeDecimal(rateRecord.hourlyRate) : 0;
      const currency = rateRecord?.currency?.code || client.currency || "USD";
      const billableAmount = e.billingType === "BILLABLE" ? hoursNum * rateNum : 0;

      const dateObj = new Date(day.workDate);
      const dayName = dateObj.toLocaleDateString("en-US", { weekday: "short" });

      dayWiseRows.push({
        id: e.id,
        workDate: workDateStr,
        dayName,
        employeeCode: emp.employeeCode,
        employeeName: emp.displayName,
        employeeEmail: emp.email,
        department: emp.department?.name || "—",
        designation: emp.designation?.name || "—",
        clientName: client.name,
        projectName: proj.name,
        projectCode: proj.projectCode,
        activityName: e.projectActivity?.name || "General",
        categoryName: e.category?.name || "Project Delivery",
        workLocation: e.workLocation?.name || "Offshore",
        shift: e.shift?.name || "Day",
        billingType: e.billingType,
        hours: hoursNum,
        description: e.description || "",
        approvalStatus: e.approvalStatus,
        timesheetStatus: ts.status,
        hourlyRate: rateNum,
        billableAmount,
        currencyCode: currency,
      });
    });

    // Build Week-wise aggregation from TimesheetHeader
    const whereHeader: any = {
      isActive: true,
    };

    if (filters?.employeeId && filters.employeeId !== "ALL") {
      whereHeader.employeeId = filters.employeeId;
    }

    if (filters?.departmentId && filters.departmentId !== "ALL") {
      whereHeader.employee = {
        departmentId: filters.departmentId,
      };
    }

    if (filters?.status && filters.status !== "ALL") {
      whereHeader.status = filters.status;
    }

    if (filters?.startDate || filters?.endDate) {
      whereHeader.weekStart = {};
      if (filters?.startDate) {
        whereHeader.weekStart.gte = new Date(filters.startDate);
      }
      if (filters?.endDate) {
        const to = new Date(filters.endDate);
        to.setHours(23, 59, 59, 999);
        whereHeader.weekStart.lte = to;
      }
    }

    const timesheetHeaders = await prisma.timesheetHeader.findMany({
      where: whereHeader,
      include: {
        employee: {
          include: {
            department: true,
            designation: true,
          },
        },
        days: {
          include: {
            entries: {
              where: { isActive: true },
              include: {
                project: true,
              },
            },
          },
        },
      },
      orderBy: {
        weekStart: "desc",
      },
    });

    const weekWiseRows: WeekWiseTimesheetReportItem[] = timesheetHeaders.map((h) => {
      const emp = h.employee;
      const weekStartStr = formatLocalDate(h.weekStart);
      const weekEndStr = formatLocalDate(h.weekEnd);
      const expectedHours = serializeDecimal(h.expectedHours);
      const submittedHours = serializeDecimal(h.submittedHours);

      let billableHours = 0;
      let nonBillableHours = 0;
      const projectsSet = new Set<string>();

      h.days.forEach((d) => {
        d.entries.forEach((ent) => {
          const hrs = serializeDecimal(ent.hours);
          if (ent.billingType === "BILLABLE") {
            billableHours += hrs;
          } else {
            nonBillableHours += hrs;
          }
          if (ent.project?.name) {
            projectsSet.add(ent.project.name);
          }
        });
      });

      // Filter by project or client if requested
      if (filters?.projectId && filters.projectId !== "ALL") {
        const hasProj = h.days.some((d) =>
          d.entries.some((e) => e.projectId === filters.projectId)
        );
        if (!hasProj) return null as any;
      }

      const startObj = new Date(h.weekStart);
      const endObj = new Date(h.weekEnd);
      const periodLabel = `${startObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })} – ${endObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`;

      return {
        id: h.id,
        weekStart: weekStartStr,
        weekEnd: weekEndStr,
        periodLabel,
        employeeCode: emp.employeeCode,
        employeeName: emp.displayName,
        employeeEmail: emp.email,
        department: emp.department?.name || "—",
        designation: emp.designation?.name || "—",
        expectedHours,
        submittedHours: submittedHours || billableHours + nonBillableHours,
        billableHours,
        nonBillableHours,
        status: h.status,
        submittedAt: h.submittedAt ? formatLocalDate(h.submittedAt) : null,
        projects: Array.from(projectsSet),
        totalBillableAmount: 0,
        currencyCode: "USD",
      };
    }).filter(Boolean);

    return {
      success: true,
      data: {
        dayWise: dayWiseRows,
        weekWise: weekWiseRows,
        filters: {
          employees: employeesList,
          projects: projectsList,
          clients: clientsList,
          departments: departmentsList,
        },
      },
    };
  } catch (error: any) {
    console.error("Error fetching timesheet reports:", error);
    return {
      success: false,
      error: error.message || "Failed to load timesheet report data",
    };
  }
}
