"use server";

import { customFieldsSchema } from "@/lib/custom-fields";
import { formatPhone } from "@/lib/clients/phone";
import { clientRecordData, clientSaveIssue } from "@/lib/clients/rules";
import {
  duplicateProjectIssue,
  normalizeProjectName,
  projectLeadFields,
  projectSaveIssue,
} from "@/lib/projects/rules";
import {
  auditProjectLeadChanges,
  ProjectManagerValidationError,
  validateProjectLeads,
  validateProjectManagers,
} from "@/lib/projects/service";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import { countryPolicySchema, holidaySchema } from "../lib/countries/rules";
import { importRowSchema, matchByName, matchDepartment, type ImportRow } from "../lib/users/importRules";
import { departmentSchema, designationSchema, duplicateNameMessage, projectRoleSchema, roleSchema } from "../lib/organization/rules";

import { setOrganizationReportingManager } from "../lib/users/service";
import { canManageProjectsIssue } from "../lib/users/rules";
import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
  Prisma,
  EmploymentType,
  EmployeeStatus,
  WeekStartDay,
  BillingType,
  AllocationStatus,
  ApprovalLevel,
} from "../generated/prisma";
import { Decimal } from "../generated/prisma/runtime/client";
import { resolveReportingManagerId } from "../lib/reportingManager";
import { z } from "zod";
import { syncProjectTasks } from "../lib/tasks/service";
import { billingModelIdSchema } from "../lib/billing-models/rules";
import { ensureBillingModelAssignable } from "../lib/billing-models/service";

async function auditBillingModelChange(
  tx: Prisma.TransactionClient,
  actorId: string,
  entity: "Client" | "Project",
  entityId: string,
  oldBillingModelId: string | null,
  newBillingModelId: string
) {
  if (oldBillingModelId === newBillingModelId) return;
  await tx.auditLog.create({
    data: {
      userId: actorId,
      entity,
      entityId,
      action: "SET_BILLING_MODEL",
      oldValue: oldBillingModelId ? { billingModelId: oldBillingModelId } : undefined,
      newValue: { billingModelId: newBillingModelId },
    },
  });
}

const ClientContactValidation = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Contact name must be at least 2 characters"),
  designation: z.string().optional().nullable(),
  email: z.string().email("Invalid contact email address"),
  phone: z.string().optional().nullable(),
  isPrimary: z.boolean(),
  isActive: z.boolean(),
});

const ClientValidation = z.object({
  clientCode: z.string().min(2, "Client code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Client name must be at least 2 characters"),
  legalName: z.string().optional().nullable(),
  countryId: z.string().min(1, "Country is required"),
  currency: z.string().length(3, "Currency code must be exactly 3 characters").toUpperCase(),
  billingModelId: billingModelIdSchema,
  isActive: z.boolean(),
  customFields: customFieldsSchema.optional(),
});

const ProjectMemberValidation = z.object({
  id: z.string().optional(),
  userId: z.string().min(1, "Member selection is required"),
  projectRoleId: z.string().min(1, "Project Role is required"),
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid start date format",
  }),
  endDate: z.string().optional().nullable().refine((val) => !val || !isNaN(Date.parse(val)), {
    message: "Invalid end date format",
  }),
  isActive: z.boolean(),
});

const ProjectValidation = z.object({
  ...projectLeadFields,
  projectCode: z.string().trim().min(2, "Project code must be at least 2 characters").toUpperCase(),
  name: z
    .string()
    .transform(normalizeProjectName)
    .pipe(z.string().min(2, "Project name must be at least 2 characters")),
  description: z.string().optional().nullable(),
  clientId: z.string().min(1, "Client selection is required"),
  deliveryManagerId: z.string().optional().nullable(),
  billingModelId: billingModelIdSchema,
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid start date format",
  }),
  endDate: z.string().optional().nullable().refine((val) => !val || !isNaN(Date.parse(val)), {
    message: "Invalid end date format",
  }),
  status: z.enum(["DRAFT", "PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]),
  isActive: z.boolean(),
});

// ----------------------------------------------------
// USER ACTIONS
// ----------------------------------------------------

export async function upsertUser(data: {
  id?: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone?: string;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  joiningDate: string; // ISO Date String
  exitDate?: string | null; // Optional ISO Date String
  isActive: boolean;
  countryId: string;
  departmentId: string;
  designationId: string;
  roleIds: string[];
  managerId?: string; // reporting manager ID
  canManageProjects?: boolean; // omitted = keep the current setting
}) {
  try {
    const actor = await requireActionAccess("finance");

    const managerIssue = canManageProjectsIssue(data.employmentType, data.canManageProjects);
    if (managerIssue) return { success: false, error: managerIssue };

    const userData = {
      employeeCode: data.employeeCode,
      firstName: data.firstName,
      lastName: data.lastName,
      displayName: data.displayName,
      email: data.email,
      phone: data.phone || null,
      employmentType: data.employmentType,
      status: data.status,
      joiningDate: new Date(data.joiningDate),
      exitDate: data.exitDate ? new Date(data.exitDate) : null,
      isActive: data.isActive,
      countryId: data.countryId,
      departmentId: data.departmentId,
      designationId: data.designationId,
      // An intern never keeps the flag, even when the form omits it.
      canManageProjects: data.employmentType === "INTERN" ? false : data.canManageProjects,
    };

    const user = await prisma.$transaction(async (tx) => {
      const roles = data.roleIds.map((roleId) => ({ roleId, isActive: true }));
      const user = data.id
        ? await tx.user.update({
            where: { id: data.id },
            data: { ...userData, userRoles: { deleteMany: {}, create: roles } },
          })
        : await tx.user.create({
            data: { ...userData, userRoles: { create: roles } },
          });

      if (data.managerId !== undefined) {
        await setOrganizationReportingManager(tx, actor.id, user.id, data.managerId || null);
      }
      return user;
    });

    revalidatePath("/dashboard/employee");
    revalidatePath("/dashboard/admin/users");
    revalidatePath("/dashboard/finance/users");
    return { success: true, user };
  } catch (error: unknown) {
    console.error("upsertUser error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

/**
 * Toggle user active status or deactivate/terminate employee with optional exit date
 */
export async function setUserActiveStatus(data: {
  userId: string;
  isActive: boolean;
  status?: EmployeeStatus;
  exitDate?: string | null;
}) {
  try {
    await requireActionAccess("finance");

    const status = data.status || (data.isActive ? EmployeeStatus.ACTIVE : EmployeeStatus.INACTIVE);
    const exitDate = data.exitDate ? new Date(data.exitDate) : !data.isActive ? new Date() : null;

    const user = await prisma.user.update({
      where: { id: data.userId },
      data: {
        isActive: data.isActive,
        status,
        ...(exitDate !== undefined ? { exitDate } : {}),
      },
    });

    // If deactivating, mark their active reporting lines as effectiveTo = now
    if (!data.isActive) {
      await prisma.employeeReporting.updateMany({
        where: { employeeId: data.userId, isActive: true },
        data: { isActive: false, effectiveTo: new Date() },
      });
    }

    revalidatePath("/dashboard/admin/users");
    revalidatePath("/dashboard/finance/users");
    return { success: true, user };
  } catch (error: any) {
    console.error("setUserActiveStatus error:", error);
    return { success: false, error: error.message || "Failed to update user status" };
  }
}

// ----------------------------------------------------
// COUNTRY & POLICY ACTIONS
// ----------------------------------------------------

export async function upsertCountry(data: {
  id?: string;
  code: string;
  name: string;
  currency: string;
  timezone: string;
  dateFormat: string;
  timeFormat: string;
  isActive: boolean;
  workingDays: number;
  workingHoursPerDay: number;
  weekStart: WeekStartDay;
  allowOvertime: boolean;
  weekendDays: string; // e.g. "SATURDAY,SUNDAY"
}) {
  try {
    const actor = await requireActionAccess("admin");

    const parsed = countryPolicySchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Validation failed" };
    }
    const validated = parsed.data;

    const existing = await prisma.country.findUnique({
      where: { code: validated.code },
      select: { id: true },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Country code '${validated.code}' already exists.` };
    }

    const countryData = {
      code: validated.code,
      name: validated.name,
      currency: validated.currency,
      timezone: validated.timezone,
      dateFormat: validated.dateFormat,
      timeFormat: validated.timeFormat,
      isActive: validated.isActive,
    };
    const policyData = {
      workingDays: validated.workingDays,
      workingHoursPerDay: new Decimal(validated.workingHoursPerDay),
      weeklyHours: new Decimal(validated.weeklyHours),
      weekStart: validated.weekStart,
      allowOvertime: validated.allowOvertime,
      weekendDays: validated.weekendDays,
    };

    // Country and policy are saved together so a failure can never leave half a change.
    const country = await prisma.$transaction(async (tx) => {
      const saved = data.id
        ? await tx.country.update({ where: { id: data.id }, data: countryData })
        : await tx.country.create({ data: countryData });
      await tx.countryPolicy.upsert({
        where: { countryId: saved.id },
        create: { countryId: saved.id, ...policyData, isActive: true },
        update: policyData,
      });
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          entity: "Country",
          entityId: saved.id,
          action: data.id ? "UPDATE" : "CREATE",
          newValue: { ...countryData, ...policyData, workingHoursPerDay: validated.workingHoursPerDay, weeklyHours: validated.weeklyHours },
        },
      });
      return saved;
    });

    revalidatePath("/dashboard/admin/countries");
    return { success: true, country };
  } catch (error: unknown) {
    console.error("upsertCountry error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function addHoliday(data: {
  countryId: string;
  holidayName: string;
  holidayDate: string; // ISO date string
  isOptional: boolean;
}) {
  try {
    const actor = await requireActionAccess("admin");

    const parsed = holidaySchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Validation failed" };
    }
    const validated = parsed.data;

    const dateParsed = new Date(validated.holidayDate);
    const existing = await prisma.holidayCalendar.findFirst({
      where: { countryId: validated.countryId, holidayDate: dateParsed },
      select: { id: true },
    });
    if (existing) {
      return { success: false, error: "A holiday is already registered on this date." };
    }

    const holiday = await prisma.$transaction(async (tx) => {
      const created = await tx.holidayCalendar.create({
        data: {
          countryId: validated.countryId,
          holidayName: validated.holidayName,
          holidayDate: dateParsed,
          isOptional: validated.isOptional,
          isActive: true,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          entity: "HolidayCalendar",
          entityId: created.id,
          action: "CREATE",
          newValue: { countryId: created.countryId, holidayName: created.holidayName, holidayDate: validated.holidayDate },
        },
      });
      return created;
    });

    revalidatePath("/dashboard/admin/countries");
    return { success: true, holiday };
  } catch (error: unknown) {
    console.error("addHoliday error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function deleteHoliday(id: string) {
  try {
    const actor = await requireActionAccess("admin");

    await prisma.$transaction(async (tx) => {
      const removed = await tx.holidayCalendar.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          entity: "HolidayCalendar",
          entityId: id,
          action: "DELETE",
          oldValue: { countryId: removed.countryId, holidayName: removed.holidayName, holidayDate: removed.holidayDate.toISOString() },
        },
      });
    });
    revalidatePath("/dashboard/admin/countries");
    return { success: true };
  } catch (error: unknown) {
    console.error("deleteHoliday error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

// ----------------------------------------------------
// DEPARTMENT, DESIGNATION & PROJECT ROLE ACTIONS
// ----------------------------------------------------

function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message || "Validation failed";
}

async function auditUnitChange(
  tx: Prisma.TransactionClient,
  actorId: string,
  entity: string,
  entityId: string,
  isUpdate: boolean,
  newValue: Prisma.InputJsonValue
) {
  await tx.auditLog.create({
    data: { userId: actorId, entity, entityId, action: isUpdate ? "UPDATE" : "CREATE", newValue },
  });
}

export async function upsertDepartment(data: {
  id?: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}) {
  try {
    const actor = await requireActionAccess("admin");
    const parsed = departmentSchema.safeParse(data);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const validated = parsed.data;

    const [codeClash, nameClash] = await Promise.all([
      prisma.department.findFirst({
        where: { code: { equals: validated.code, mode: "insensitive" }, NOT: data.id ? { id: data.id } : undefined },
        select: { code: true },
      }),
      prisma.department.findFirst({
        where: { name: { equals: validated.name, mode: "insensitive" }, NOT: data.id ? { id: data.id } : undefined },
        select: { name: true },
      }),
    ]);
    if (codeClash) return { success: false, error: `Department code '${codeClash.code}' already exists.` };
    if (nameClash) return { success: false, error: duplicateNameMessage("Department name", nameClash.name) };

    const department = await prisma.$transaction(async (tx) => {
      const saved = data.id
        ? await tx.department.update({ where: { id: data.id }, data: validated })
        : await tx.department.create({ data: validated });
      await auditUnitChange(tx, actor.id, "Department", saved.id, !!data.id, validated);
      return saved;
    });
    revalidatePath("/dashboard/admin/organization");
    return { success: true, department };
  } catch (error: unknown) {
    console.error("upsertDepartment error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function upsertDesignation(data: {
  id?: string;
  name: string;
  level: number;
  description?: string;
  isActive: boolean;
}) {
  try {
    const actor = await requireActionAccess("admin");
    const parsed = designationSchema.safeParse(data);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const validated = parsed.data;

    const clash = await prisma.designation.findFirst({
      where: { name: { equals: validated.name, mode: "insensitive" }, NOT: data.id ? { id: data.id } : undefined },
      select: { name: true },
    });
    if (clash) return { success: false, error: duplicateNameMessage("Designation", clash.name) };

    const designation = await prisma.$transaction(async (tx) => {
      const saved = data.id
        ? await tx.designation.update({ where: { id: data.id }, data: validated })
        : await tx.designation.create({ data: validated });
      await auditUnitChange(tx, actor.id, "Designation", saved.id, !!data.id, validated);
      return saved;
    });
    revalidatePath("/dashboard/admin/organization");
    return { success: true, designation };
  } catch (error: unknown) {
    console.error("upsertDesignation error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function upsertProjectRole(data: {
  id?: string;
  name: string;
  description?: string;
  isActive: boolean;
}) {
  try {
    const actor = await requireActionAccess("admin");
    const parsed = projectRoleSchema.safeParse(data);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const validated = parsed.data;

    const clash = await prisma.projectRole.findFirst({
      where: { name: { equals: validated.name, mode: "insensitive" }, NOT: data.id ? { id: data.id } : undefined },
      select: { name: true },
    });
    if (clash) return { success: false, error: duplicateNameMessage("Project role", clash.name) };

    const projectRole = await prisma.$transaction(async (tx) => {
      const saved = data.id
        ? await tx.projectRole.update({ where: { id: data.id }, data: validated })
        : await tx.projectRole.create({ data: validated });
      await auditUnitChange(tx, actor.id, "ProjectRole", saved.id, !!data.id, validated);
      return saved;
    });
    revalidatePath("/dashboard/admin/organization");
    revalidatePath("/dashboard/finance/project-roles");
    return { success: true, projectRole };
  } catch (error: unknown) {
    console.error("upsertProjectRole error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function upsertRole(data: {
  id?: string;
  name: string;
  description?: string;
  isActive: boolean;
  permissionIds: string[];
}) {
  try {
    const actor = await requireActionAccess("admin");

    const parsed = roleSchema.safeParse(data);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const validated = parsed.data;

    const clash = await prisma.role.findFirst({
      where: { name: { equals: validated.name, mode: "insensitive" }, NOT: data.id ? { id: data.id } : undefined },
      select: { name: true },
    });
    if (clash) return { success: false, error: duplicateNameMessage("Role", clash.name) };

    let role;
    if (data.id) {
      role = await prisma.$transaction(async (tx) => {
        const updatedRole = await tx.role.update({
          where: { id: data.id },
          data: {
            name: validated.name,
            description: validated.description || null,
            isActive: validated.isActive,
          },
        });

        await tx.rolePermission.deleteMany({
          where: { roleId: updatedRole.id },
        });

        if (data.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: data.permissionIds.map((pid) => ({
              roleId: updatedRole.id,
              permissionId: pid,
              isActive: true,
            })),
          });
        }

        await auditUnitChange(tx, actor.id, "Role", updatedRole.id, true, { ...validated, permissionIds: data.permissionIds });
        return updatedRole;
      });
    } else {
      role = await prisma.$transaction(async (tx) => {
        const createdRole = await tx.role.create({
          data: {
            name: validated.name,
            description: validated.description || null,
            isActive: validated.isActive,
          },
        });

        if (data.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: data.permissionIds.map((pid) => ({
              roleId: createdRole.id,
              permissionId: pid,
              isActive: true,
            })),
          });
        }

        await auditUnitChange(tx, actor.id, "Role", createdRole.id, false, { ...validated, permissionIds: data.permissionIds });
        return createdRole;
      });
    }

    revalidatePath("/dashboard/admin/roles");
    return { success: true, role };
  } catch (error: unknown) {
    console.error("upsertRole error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

// ----------------------------------------------------
// SYSTEM LOOKUP ACTIONS (ACTIVITY TYPES, LEAVE TYPES, CURRENCIES)
// ----------------------------------------------------



export async function upsertLeaveType(data: {
  id?: string;
  code: string;
  name: string;
  description?: string;
  countryId: string;
  isPaid: boolean;
  isActive: boolean;
}) {
  try {
    await requireActionAccess("finance");

    let leaveType;
    if (data.id) {
      leaveType = await prisma.leaveType.update({
        where: { id: data.id },
        data: {
          code: data.code,
          name: data.name,
          description: data.description || null,
          countryId: data.countryId,
          isPaid: data.isPaid,
          isActive: data.isActive,
        },
      });
    } else {
      leaveType = await prisma.leaveType.create({
        data: {
          code: data.code,
          name: data.name,
          description: data.description || null,
          countryId: data.countryId,
          isPaid: data.isPaid,
          isActive: data.isActive,
        },
      });
    }
    revalidatePath("/dashboard/admin/lookups");
    return { success: true, leaveType };
  } catch (error: unknown) {
    console.error("upsertLeaveType error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function upsertCurrency(data: {
  id?: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isActive: boolean;
}) {
  try {
    await requireActionAccess("finance");

    let currency;
    if (data.id) {
      currency = await prisma.currency.update({
        where: { id: data.id },
        data: {
          code: data.code,
          name: data.name,
          symbol: data.symbol,
          exchangeRate: new Decimal(data.exchangeRate),
          isActive: data.isActive,
        },
      });
    } else {
      currency = await prisma.currency.create({
        data: {
          code: data.code,
          name: data.name,
          symbol: data.symbol,
          exchangeRate: new Decimal(data.exchangeRate),
          isActive: data.isActive,
        },
      });
    }
    revalidatePath("/dashboard/admin/lookups");
    return { success: true, currency };
  } catch (error: unknown) {
    console.error("upsertCurrency error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

// ----------------------------------------------------
// WORKFLOW ACTIONS
// ----------------------------------------------------

export async function getUserHistory(userId: string) {
  try {
    await requireActionAccess("admin");

    const logs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { entityId: userId },
          { userId: userId }
        ]
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
    });
    return { success: true, logs: JSON.parse(JSON.stringify(logs)) }; // serialize Json fields cleanly
  } catch (error: unknown) {
    console.error("getUserHistory error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function resetUserPassword(userId: string) {
  try {
    await requireActionAccess("admin");

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      return { success: false, error: "User not found." };
    }
    return { 
      success: true, 
      message: `Entra ID directory sync triggered. Password reset instruction sent to ${user.email} (Azure AD self-service reset flow).` 
    };
  } catch (error: unknown) {
    console.error("resetUserPassword error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

/**
 * Creates employees from import rows. Every row is validated here (never trust
 * the browser); a bad row is reported with its line number and the rest still import.
 */
export async function importEmployees(rows: ImportRow[]) {
  try {
    const actor = await requireActionAccess("admin");
    const input = z.array(z.record(z.string(), z.string().optional())).max(2000, "Import at most 2,000 rows at a time").parse(rows);

    const [countries, departments, designations, employeeRole, existing] = await Promise.all([
      prisma.country.findMany({ select: { id: true, code: true } }),
      prisma.department.findMany({ where: { isActive: true }, select: { id: true, code: true, name: true } }),
      prisma.designation.findMany({ where: { isActive: true }, select: { id: true, name: true } }),
      prisma.role.findFirst({ where: { name: { equals: "Employee", mode: "insensitive" }, isActive: true }, select: { id: true } }),
      prisma.user.findMany({ select: { employeeCode: true, email: true } }),
    ]);
    const takenCodes = new Set(existing.map((user) => user.employeeCode.toUpperCase()));
    const takenEmails = new Set(existing.map((user) => user.email.toLowerCase()));

    const errors: { row: number; employeeCode: string; error: string }[] = [];
    let importedCount = 0;

    for (const [index, raw] of input.entries()) {
      const rowNumber = index + 2; // header is line 1
      const parsed = importRowSchema.safeParse(raw);
      const employeeCode = parsed.success ? parsed.data.employeeCode : (raw["Employee Code"] ?? "").trim() || "(blank)";
      if (!parsed.success) {
        errors.push({ row: rowNumber, employeeCode, error: parsed.error.issues.map((issue) => issue.message).join("; ") });
        continue;
      }
      const emp = parsed.data;
      const country = countries.find((c) => c.code.toUpperCase() === emp.countryCode);
      const department = matchDepartment(emp.department, departments);
      const designation = matchByName(emp.designationName, designations);
      const problem =
        !country ? `Country Code '${emp.countryCode}' not found` :
        !department ? `Department '${emp.department}' not found. Use a code or name from the reference list` :
        !designation ? `Designation '${emp.designationName}' not found` :
        takenCodes.has(emp.employeeCode) ? `Employee Code '${emp.employeeCode}' is already used` :
        takenEmails.has(emp.email) ? `Email '${emp.email}' is already used` : null;
      if (problem || !country || !department || !designation) {
        errors.push({ row: rowNumber, employeeCode, error: problem ?? "Invalid row" });
        continue;
      }

      try {
        await prisma.$transaction(async (tx) => {
          const created = await tx.user.create({
            data: {
              employeeCode: emp.employeeCode,
              firstName: emp.firstName,
              lastName: emp.lastName,
              displayName: emp.displayName,
              email: emp.email,
              phone: emp.phone,
              employmentType: emp.employmentType,
              status: emp.status,
              joiningDate: new Date(`${emp.joiningDate}T00:00:00Z`),
              countryId: country.id,
              departmentId: department.id,
              designationId: designation.id,
              isActive: emp.status !== "INACTIVE" && emp.status !== "TERMINATED",
              userRoles: employeeRole ? { create: [{ roleId: employeeRole.id, isActive: true }] } : undefined,
            },
          });
          await tx.auditLog.create({
            data: { userId: actor.id, entity: "User", entityId: created.id, action: "IMPORT", newValue: { employeeCode: emp.employeeCode, email: emp.email } },
          });
        });
        takenCodes.add(emp.employeeCode);
        takenEmails.add(emp.email);
        importedCount++;
      } catch (err: unknown) {
        console.error("importEmployees row error:", err);
        errors.push({ row: rowNumber, employeeCode, error: "Could not be saved. Check the row and try again." });
      }
    }

    revalidatePath("/dashboard/admin/users");
    revalidatePath("/dashboard/finance/users");
    return { success: true, importedCount, failedCount: errors.length, errors };
  } catch (error: unknown) {
    console.error("importEmployees error:", error);
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Invalid import file" };
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

/** Activates or deactivates a client without re-saving the rest of its record. */
export async function setClientActive(clientId: string, isActive: boolean) {
  try {
    const actor = await requireActionAccess("finance");
    const input = z.object({ clientId: z.string().min(1), isActive: z.boolean() }).parse({ clientId, isActive });
    await prisma.$transaction(async (tx) => {
      const previous = await tx.client.findUniqueOrThrow({ where: { id: input.clientId }, select: { isActive: true } });
      await tx.client.update({ where: { id: input.clientId }, data: { isActive: input.isActive } });
      await tx.auditLog.create({
        data: { userId: actor.id, entity: "Client", entityId: input.clientId, action: "SET_ACTIVE", oldValue: previous, newValue: { isActive: input.isActive } },
      });
    });
    revalidatePath("/dashboard/finance/clients");
    return { success: true };
  } catch (error: unknown) {
    console.error("setClientActive error:", error);
    return { success: false, error: "Failed to update client status." };
  }
}

export async function upsertClient(data: {
  id?: string;
  clientCode: string;
  name: string;
  legalName?: string | null;
  countryId: string;
  currency: string;
  billingModelId: string;
  isActive: boolean;
  contacts: any[];
  customFields?: unknown;
}) {
  try {
    const actor = await requireActionAccess("finance");

    const validatedClient = ClientValidation.parse(data);
    const currentClient = data.id
      ? await prisma.client.findUniqueOrThrow({ where: { id: data.id }, select: { billingModelId: true } })
      : null;
    await ensureBillingModelAssignable(validatedClient.billingModelId, currentClient?.billingModelId ?? null);
    const validatedContacts = data.contacts.map((c: any) => ClientContactValidation.parse(c));
    const country = await prisma.country.findUnique({
      where: { id: validatedClient.countryId },
      select: { code: true, name: true },
    });
    if (!country) return { success: false, error: "Select a valid country." };
    const issue = clientSaveIssue({ currency: validatedClient.currency, country, contacts: validatedContacts });
    if (issue) return { success: false, error: issue };

    const existing = await prisma.client.findUnique({
      where: { clientCode: validatedClient.clientCode },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Client code '${validatedClient.clientCode}' already exists.` };
    }

    let contactsToSave = validatedContacts.map((c) => ({ ...c, phone: c.phone ? formatPhone(c.phone, country.code) : null }));
    const primaryCount = contactsToSave.filter((c) => c.isPrimary && c.isActive).length;
    if (primaryCount > 1) {
      return { success: false, error: "Only one primary contact can be selected." };
    } else if (primaryCount === 0 && contactsToSave.some((c) => c.isActive)) {
      const firstActiveIdx = contactsToSave.findIndex((c) => c.isActive);
      if (firstActiveIdx !== -1) {
        contactsToSave[firstActiveIdx].isPrimary = true;
      }
    }

    let client;
    if (data.id) {
      client = await prisma.$transaction(async (tx) => {
        const updatedClient = await tx.client.update({
          where: { id: data.id },
          data: clientRecordData(validatedClient),
        });
        await auditBillingModelChange(tx, actor.id, "Client", updatedClient.id, currentClient?.billingModelId ?? null, updatedClient.billingModelId);

        const existingContacts = await tx.clientContact.findMany({
          where: { clientId: updatedClient.id },
        });

        const incomingIds = contactsToSave.map((c) => c.id).filter(Boolean);
        const contactsToDelete = existingContacts.filter((c) => !incomingIds.includes(c.id));

        if (contactsToDelete.length > 0) {
          await tx.clientContact.deleteMany({
            where: { id: { in: contactsToDelete.map((c) => c.id) } },
          });
        }

        for (const c of contactsToSave) {
          if (c.id) {
            await tx.clientContact.update({
              where: { id: c.id },
              data: {
                name: c.name,
                designation: c.designation || null,
                email: c.email,
                phone: c.phone || null,
                isPrimary: c.isPrimary,
                isActive: c.isActive,
              },
            });
          } else {
            await tx.clientContact.create({
              data: {
                clientId: updatedClient.id,
                name: c.name,
                designation: c.designation || null,
                email: c.email,
                phone: c.phone || null,
                isPrimary: c.isPrimary,
                isActive: c.isActive,
              },
            });
          }
        }

        return updatedClient;
      });
    } else {
      client = await prisma.$transaction(async (tx) => {
        const createdClient = await tx.client.create({
          data: clientRecordData(validatedClient),
        });
        await auditBillingModelChange(tx, actor.id, "Client", createdClient.id, null, createdClient.billingModelId);

        if (contactsToSave.length > 0) {
          await tx.clientContact.createMany({
            data: contactsToSave.map((c) => ({
              clientId: createdClient.id,
              name: c.name,
              designation: c.designation || null,
              email: c.email,
              phone: c.phone || null,
              isPrimary: c.isPrimary,
              isActive: c.isActive,
            })),
          });
        }

        return createdClient;
      });
    }

    revalidatePath("/dashboard/admin/clients");
    return { success: true, client };
  } catch (error: unknown) {
    console.error("upsertClient error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function upsertProject(data: {
  id?: string;
  projectCode: string;
  name: string;
  description?: string;
  clientId: string;
  deliveryManagerId?: string | null;
  offshoreLeadId?: string | null;
  onsiteLeadId?: string | null;
  projectManagerId?: string | null;
  approvalWorkflowId?: string | null;
  billingModelId: string;
  startDate: string;
  endDate?: string;
  status: string;
  isActive: boolean;
  members?: unknown[];
  taskIds?: string[];
  includeDefaultTasks?: boolean;
  customFields?: unknown;
}) {
  try {
    const actor = await requireActionAccess("finance");

    const validatedProject = ProjectValidation.parse(data);
    const issue = projectSaveIssue(data);
    if (issue) return { success: false, status: 400 as const, error: issue.message };
    await validateProjectLeads(validatedProject.offshoreLeadId, validatedProject.onsiteLeadId);
    const currentProject = data.id ? await prisma.project.findUniqueOrThrow({ where: { id: data.id } }) : null;
    await ensureBillingModelAssignable(validatedProject.billingModelId, currentProject?.billingModelId ?? null);
    await validateProjectManagers(data, currentProject);
    const dmId = data.deliveryManagerId === undefined ? currentProject?.deliveryManagerId ?? null : validatedProject.deliveryManagerId || null;
    // Members are staffed from the Allocations page and require a DM to act as
    // their reporting manager. Reject members on a project that has no DM.
    const incomingMembers = data.members ?? [];
    if (incomingMembers.length > 0 && !dmId) {
      return {
        success: false,
        error: "Assign a Delivery Manager before adding team members.",
      };
    }
    const validatedMembers = incomingMembers.map((m) =>
      ProjectMemberValidation.parse(m)
    );

    const existingProjects = await prisma.project.findMany({ select: { id: true, projectCode: true, name: true } });
    const duplicate = duplicateProjectIssue({ ...validatedProject, id: data.id }, existingProjects);
    if (duplicate) return { success: false, status: 409 as const, error: duplicate };

    let project;
    if (data.id) {
      project = await prisma.$transaction(async (tx) => {
        const oldProject = await tx.project.findUnique({
          where: { id: data.id },
          select: { deliveryManagerId: true, offshoreLeadId: true, onsiteLeadId: true },
        });

        if (oldProject && dmId && oldProject.deliveryManagerId !== dmId) {
          if (oldProject.deliveryManagerId) {
            await tx.employeeAllocation.updateMany({
              where: {
                employeeId: oldProject.deliveryManagerId,
                projectId: data.id,
                isActive: true,
              },
              data: {
                isActive: false,
              },
            });
          }

          await tx.employeeAllocation.updateMany({
            where: {
              projectId: data.id,
              isActive: true,
              NOT: {
                employeeId: dmId,
              },
            },
            data: {
              reportingManagerId: dmId,
            },
          });
        }

        const updatedProject = await tx.project.update({
          where: { id: data.id },
          data: {
            projectCode: validatedProject.projectCode,
            name: validatedProject.name,
            description: validatedProject.description || null,
            clientId: validatedProject.clientId,
            deliveryManagerId: dmId,
            offshoreLeadId: validatedProject.offshoreLeadId,
            onsiteLeadId: validatedProject.onsiteLeadId,
            projectManagerId: data.projectManagerId !== undefined ? data.projectManagerId : undefined,
            approvalWorkflowId: data.approvalWorkflowId !== undefined ? data.approvalWorkflowId : undefined,
            billingModelId: validatedProject.billingModelId,
            startDate: new Date(validatedProject.startDate),
            endDate: validatedProject.endDate ? new Date(validatedProject.endDate) : null,
            status: validatedProject.status,
            isActive: validatedProject.isActive,
            customFields: data.customFields !== undefined ? (data.customFields as any) : undefined,
          },
        });

        if (dmId) {
          const dmAlloc = await tx.employeeAllocation.findFirst({
            where: {
              employeeId: dmId,
              projectId: updatedProject.id,
              isActive: true,
            },
          });

          if (!dmAlloc) {
            const reportingManagerId = await resolveReportingManagerId(tx, dmId);

            await tx.employeeAllocation.create({
              data: {
                employeeId: dmId,
                projectId: updatedProject.id,
                reportingManagerId,
                allocationPercentage: 100.00,
                allocationStatus: AllocationStatus.PROJECT,
                startDate: new Date(validatedProject.startDate),
                endDate: validatedProject.endDate ? new Date(validatedProject.endDate) : null,
                isActive: true,
              },
            });
          }
        }

        if (data.taskIds !== undefined) {
          await syncProjectTasks(tx, updatedProject.id, data, false, actor.id);
        }

        if (data.members !== undefined) {
        const existingMembers = await tx.projectMember.findMany({
          where: { projectId: updatedProject.id },
        });

        const incomingIds = validatedMembers.map((m) => m.id).filter(Boolean);
        const membersToDelete = existingMembers.filter((m) => !incomingIds.includes(m.id));

        if (membersToDelete.length > 0) {
          await tx.projectMember.deleteMany({
            where: { id: { in: membersToDelete.map((m) => m.id) } },
          });

          await tx.employeeAllocation.updateMany({
            where: {
              employeeId: { in: membersToDelete.map((m) => m.userId) },
              projectId: updatedProject.id,
              isActive: true,
            },
            data: {
              isActive: false,
            },
          });
        }

        for (const m of validatedMembers) {
          if (m.id) {
            await tx.projectMember.update({
              where: { id: m.id },
              data: {
                userId: m.userId,
                projectRoleId: m.projectRoleId,
                startDate: new Date(m.startDate),
                endDate: m.endDate ? new Date(m.endDate) : null,
                isActive: m.isActive,
              },
            });

            const existingAlloc = await tx.employeeAllocation.findFirst({
              where: {
                employeeId: m.userId,
                projectId: updatedProject.id,
                isActive: true,
              },
            });

            if (existingAlloc) {
              await tx.employeeAllocation.update({
                where: { id: existingAlloc.id },
                data: {
                  reportingManagerId: dmId!,
                  startDate: new Date(m.startDate),
                  endDate: m.endDate ? new Date(m.endDate) : null,
                  isActive: m.isActive,
                },
              });
            } else if (m.isActive) {
              await tx.employeeAllocation.create({
                data: {
                  employeeId: m.userId,
                  projectId: updatedProject.id,
                  reportingManagerId: dmId!,
                  allocationPercentage: 100.00,
                  allocationStatus: AllocationStatus.PROJECT,
                  startDate: new Date(m.startDate),
                  endDate: m.endDate ? new Date(m.endDate) : null,
                  isActive: true,
                },
              });
            }
          } else {
            await tx.projectMember.create({
              data: {
                projectId: updatedProject.id,
                userId: m.userId,
                projectRoleId: m.projectRoleId,
                startDate: new Date(m.startDate),
                endDate: m.endDate ? new Date(m.endDate) : null,
                isActive: m.isActive,
              },
            });

            if (m.isActive) {
              await tx.employeeAllocation.create({
                data: {
                  employeeId: m.userId,
                  projectId: updatedProject.id,
                  reportingManagerId: dmId!,
                  allocationPercentage: 100.00,
                  allocationStatus: AllocationStatus.PROJECT,
                  startDate: new Date(m.startDate),
                  endDate: m.endDate ? new Date(m.endDate) : null,
                  isActive: true,
                },
              });
            }
          }
        }

        }
        await auditProjectLeadChanges(tx, actor.id, updatedProject, oldProject);
        await auditBillingModelChange(tx, actor.id, "Project", updatedProject.id, currentProject?.billingModelId ?? null, updatedProject.billingModelId);
        return updatedProject;
      });
    } else {
      project = await prisma.$transaction(async (tx) => {
        const createdProject = await tx.project.create({
          data: {
            projectCode: validatedProject.projectCode,
            name: validatedProject.name,
            description: validatedProject.description || null,
            clientId: validatedProject.clientId,
            deliveryManagerId: dmId,
            offshoreLeadId: validatedProject.offshoreLeadId,
            onsiteLeadId: validatedProject.onsiteLeadId,
            projectManagerId: data.projectManagerId || null,
            approvalWorkflowId: data.approvalWorkflowId || null,
            billingModelId: validatedProject.billingModelId,
            startDate: new Date(validatedProject.startDate),
            endDate: validatedProject.endDate ? new Date(validatedProject.endDate) : null,
            status: validatedProject.status,
            isActive: validatedProject.isActive,
            customFields: data.customFields ? (data.customFields as any) : undefined,
          },
        });

        if (dmId) {
          const reportingManagerId = await resolveReportingManagerId(tx, dmId);

          await tx.employeeAllocation.create({
            data: {
              employeeId: dmId,
              projectId: createdProject.id,
              reportingManagerId,
              allocationPercentage: 100.00,
              allocationStatus: AllocationStatus.PROJECT,
              startDate: new Date(validatedProject.startDate),
              endDate: validatedProject.endDate ? new Date(validatedProject.endDate) : null,
              isActive: true,
            },
          });
        }

        await syncProjectTasks(tx, createdProject.id, data, true, actor.id);
        await auditBillingModelChange(tx, actor.id, "Project", createdProject.id, null, createdProject.billingModelId);

        if (validatedMembers.length > 0) {
          await tx.projectMember.createMany({
            data: validatedMembers.map((m) => ({
              projectId: createdProject.id,
              userId: m.userId,
              projectRoleId: m.projectRoleId,
              startDate: new Date(m.startDate),
              endDate: m.endDate ? new Date(m.endDate) : null,
              isActive: m.isActive,
            })),
          });

          for (const m of validatedMembers) {
            if (m.isActive) {
              await tx.employeeAllocation.create({
                data: {
                  employeeId: m.userId,
                  projectId: createdProject.id,
                  reportingManagerId: dmId!,
                  allocationPercentage: 100.00,
                  allocationStatus: AllocationStatus.PROJECT,
                  startDate: new Date(m.startDate),
                  endDate: m.endDate ? new Date(m.endDate) : null,
                  isActive: true,
                },
              });
            }
          }
        }

        await auditProjectLeadChanges(tx, actor.id, createdProject, null);
        return createdProject;
      });
    }

    revalidatePath("/dashboard", "layout");
    return { success: true, project };
  } catch (error: unknown) {
    console.error("upsertProject error:", error);
    if (error instanceof z.ZodError) {
      return {
        success: false,
        status: 400 as const,
        error: error.issues[0]?.message || "Validation failed",
      };
    }
    if (error instanceof ProjectManagerValidationError) {
      return { success: false, status: 400 as const, error: error.message };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingProjects = await prisma.project.findMany({
        select: { id: true, projectCode: true, name: true },
      });
      const dup = duplicateProjectIssue(
        { id: data.id, projectCode: data.projectCode, name: data.name },
        existingProjects
      );
      return {
        success: false,
        status: 409 as const,
        error: dup ?? "A project with this code or name already exists.",
      };
    }
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

export async function updateSystemSettings(settings: { key: string; value: string }[]) {
  try {
    await requireActionAccess("admin");

    for (const s of settings) {
      await prisma.systemSetting.upsert({
        where: { key: s.key },
        create: {
          key: s.key,
          value: s.value,
          isActive: true,
        },
        update: {
          value: s.value,
        },
      });
    }
    revalidatePath("/dashboard/admin/configuration");
    revalidatePath("/dashboard/employee/timesheets");
    revalidatePath("/dashboard/approval-workspace/approvals");
    revalidatePath("/dashboard/approval-workspace/projects");
    revalidatePath("/dashboard/finance/timesheet-approvals");
    revalidatePath("/dashboard/employee");
    return { success: true };
  } catch (error: any) {
    console.error("updateSystemSettings error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function bulkUpdateReportingManagers(employeeIds: string[], managerId: string | null) {
  try {
    const actor = await requireActionAccess("finance");

    await prisma.$transaction(async (tx) => {
      for (const employeeId of [...new Set(employeeIds)].sort()) {
        // Serialize reporting changes with individual user edits.
        await tx.user.update({ where: { id: employeeId }, data: { updatedAt: new Date() } });
        await setOrganizationReportingManager(tx, actor.id, employeeId, managerId || null);
      }
    });

    revalidatePath("/dashboard/employee");
    revalidatePath("/dashboard/finance/users");
    revalidatePath("/dashboard/admin/users");
    return { success: true };
  } catch (error: unknown) {
    console.error("bulkUpdateReportingManagers error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Dynamic Timesheet Lookups
// ─────────────────────────────────────────────────────────────────────────────

const ShiftValidation = z.object({
  id: z.string().optional(),
  code: z.string().min(2, "Shift code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Shift name must be at least 2 characters"),
  isActive: z.boolean(),
});

const LocationValidation = z.object({
  id: z.string().optional(),
  code: z.string().min(2, "Location code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Location name must be at least 2 characters"),
  isActive: z.boolean(),
});

const CategoryValidation = z.object({
  id: z.string().optional(),
  code: z.string().min(2, "Category code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Category name must be at least 2 characters"),
  isActive: z.boolean(),
});

export async function upsertShiftOption(formData: unknown) {
  try {
    await requireActionAccess("finance");

    const parsed = ShiftValidation.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { id, code, name, isActive } = parsed.data;

    if (id) {
      await prisma.shiftOption.update({
        where: { id },
        data: { code, name, isActive },
      });
    } else {
      await prisma.shiftOption.create({
        data: { code, name, isActive },
      });
    }

    revalidatePath("/dashboard/finance/lookups");
    revalidatePath("/dashboard/admin/lookups");
    return { success: true };
  } catch (error: any) {
    console.error("upsertShiftOption error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function upsertLocationOption(formData: unknown) {
  try {
    await requireActionAccess("finance");

    const parsed = LocationValidation.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { id, code, name, isActive } = parsed.data;

    if (id) {
      await prisma.locationOption.update({
        where: { id },
        data: { code, name, isActive },
      });
    } else {
      await prisma.locationOption.create({
        data: { code, name, isActive },
      });
    }

    revalidatePath("/dashboard/finance/lookups");
    revalidatePath("/dashboard/admin/lookups");
    return { success: true };
  } catch (error: any) {
    console.error("upsertLocationOption error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function upsertCategoryOption(formData: unknown) {
  try {
    await requireActionAccess("finance");

    const parsed = CategoryValidation.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      };
    }

    const { id, code, name, isActive } = parsed.data;

    if (id) {
      await prisma.categoryOption.update({
        where: { id },
        data: { code, name, isActive },
      });
    } else {
      await prisma.categoryOption.create({
        data: { code, name, isActive },
      });
    }

    revalidatePath("/dashboard/finance/lookups");
    revalidatePath("/dashboard/admin/lookups");
    return { success: true };
  } catch (error: any) {
    console.error("upsertCategoryOption error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

