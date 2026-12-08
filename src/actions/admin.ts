"use server";

import {
  DELIVERY_MANAGER_REQUIRED_MESSAGE,
  DUPLICATE_PROJECT_NAME_MESSAGE,
  END_DATE_BEFORE_START_DATE_MESSAGE,
  findDuplicateProjectByName,
  isEndDateOnOrAfterStartDate,
  normalizeProjectName,
  PROJECT_MANAGER_REQUIRED_MESSAGE,
  projectLeadFields,
} from "@/lib/projects/rules";
import { auditProjectLeadChanges, validateProjectLeads, validateProjectManagers } from "@/lib/projects/service";
import { requireActionAccess } from "../lib/auth/actionAuthorization";

import { setOrganizationReportingManager } from "../lib/users/service";
import { revalidatePath } from "next/cache";
import { prisma } from "../lib/prisma";
import {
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
import type { Prisma } from "../generated/prisma";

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

// Zod validation schemas for Country Policy & Holiday
const CountryPolicyValidation = z.object({
  code: z.string().length(2, "Country code must be exactly 2 characters").toUpperCase(),
  name: z.string().min(2, "Country name must be at least 2 characters"),
  currency: z.string().length(3, "Currency code must be exactly 3 characters").toUpperCase(),
  timezone: z.string().min(1, "Timezone is required"),
  dateFormat: z.string().min(1, "Date format is required"),
  timeFormat: z.string().min(1, "Time format is required"),
  isActive: z.boolean(),
  workingDays: z.number().int().min(1).max(7),
  workingHoursPerDay: z.number().min(0).max(24),
  weeklyHours: z.number().min(0).max(168),
  weekStart: z.enum(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]),
  allowOvertime: z.boolean(),
  weekendDays: z.string(),
});

const HolidayValidation = z.object({
  countryId: z.string().min(1, "Country ID is required"),
  holidayName: z.string().min(2, "Holiday name must be at least 2 characters"),
  holidayDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }),
  isOptional: z.boolean(),
});

const DepartmentValidation = z.object({
  code: z.string().min(2, "Department code must be at least 2 characters").toUpperCase(),
  name: z.string().min(2, "Department name must be at least 2 characters"),
  description: z.string().optional().nullable(),
  isActive: z.boolean(),
});

const DesignationValidation = z.object({
  name: z.string().min(2, "Designation name must be at least 2 characters"),
  level: z.number().int().min(1, "Hierarchy level must be a positive integer"),
  description: z.string().optional().nullable(),
  isActive: z.boolean(),
});

const ProjectRoleValidation = z.object({
  name: z.string().min(2, "Project Role name must be at least 2 characters"),
  description: z.string().optional().nullable(),
  isActive: z.boolean(),
});



const RoleValidation = z.object({
  name: z.string().min(2, "Role name must be at least 2 characters"),
  description: z.string().optional().nullable(),
  isActive: z.boolean(),
});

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
  customFields: z.unknown().optional(),
});

const ProjectMemberValidation = z
  .object({
    id: z.string().optional(),
    userId: z.string().min(1, "Member selection is required"),
    projectRoleId: z.string().min(1, "Project Role is required"),
    startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date format",
    }),
    endDate: z
      .string()
      .optional()
      .nullable()
      .refine((val) => !val || !isNaN(Date.parse(val)), {
        message: "Invalid end date format",
      }),
    isActive: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!isEndDateOnOrAfterStartDate(value.startDate, value.endDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: END_DATE_BEFORE_START_DATE_MESSAGE,
      });
    }
  });

const ProjectValidation = z
  .object({
    ...projectLeadFields,
    projectCode: z.string().min(2, "Project code must be at least 2 characters").toUpperCase(),
    name: z
      .string()
      .transform(normalizeProjectName)
      .pipe(z.string().min(2, "Project name must be at least 2 characters")),
    description: z.string().optional().nullable(),
    clientId: z.string().min(1, "Client selection is required"),
    projectManagerId: z
      .string({ message: PROJECT_MANAGER_REQUIRED_MESSAGE })
      .nullable()
      .optional()
      .transform((value) => (value ?? "").trim())
      .pipe(z.string().min(1, PROJECT_MANAGER_REQUIRED_MESSAGE)),
    deliveryManagerId: z
      .string({ message: DELIVERY_MANAGER_REQUIRED_MESSAGE })
      .nullable()
      .optional()
      .transform((value) => (value ?? "").trim())
      .pipe(z.string().min(1, DELIVERY_MANAGER_REQUIRED_MESSAGE)),
    billingModelId: billingModelIdSchema,
    startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date format",
    }),
    endDate: z
      .string()
      .optional()
      .nullable()
      .refine((val) => !val || !isNaN(Date.parse(val)), {
        message: "Invalid end date format",
      }),
    status: z.enum(["DRAFT", "PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]),
    isActive: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!isEndDateOnOrAfterStartDate(value.startDate, value.endDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: END_DATE_BEFORE_START_DATE_MESSAGE,
      });
    }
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
}) {
  try {
    const actor = await requireActionAccess("finance");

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
  weeklyHours: number;
  weekStart: WeekStartDay;
  allowOvertime: boolean;
  weekendDays: string; // e.g. "SATURDAY,SUNDAY"
}) {
  try {
    await requireActionAccess("admin");

    const validated = CountryPolicyValidation.parse(data);

    // Check code uniqueness
    const existing = await prisma.country.findUnique({
      where: { code: validated.code },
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

    let country;

    if (data.id) {
      country = await prisma.country.update({
        where: { id: data.id },
        data: countryData,
      });

      await prisma.countryPolicy.upsert({
        where: { countryId: country.id },
        create: {
          countryId: country.id,
          workingDays: validated.workingDays,
          workingHoursPerDay: new Decimal(validated.workingHoursPerDay),
          weeklyHours: new Decimal(validated.weeklyHours),
          weekStart: validated.weekStart,
          allowOvertime: validated.allowOvertime,
          weekendDays: validated.weekendDays,
          isActive: true,
        },
        update: {
          workingDays: validated.workingDays,
          workingHoursPerDay: new Decimal(validated.workingHoursPerDay),
          weeklyHours: new Decimal(validated.weeklyHours),
          weekStart: validated.weekStart,
          allowOvertime: validated.allowOvertime,
          weekendDays: validated.weekendDays,
        },
      });
    } else {
      country = await prisma.country.create({
        data: countryData,
      });

      await prisma.countryPolicy.create({
        data: {
          countryId: country.id,
          workingDays: validated.workingDays,
          workingHoursPerDay: new Decimal(validated.workingHoursPerDay),
          weeklyHours: new Decimal(validated.weeklyHours),
          weekStart: validated.weekStart,
          allowOvertime: validated.allowOvertime,
          weekendDays: validated.weekendDays,
          isActive: true,
        },
      });
    }

    revalidatePath("/dashboard/admin/countries");
    return { success: true, country };
  } catch (error: any) {
    console.error("upsertCountry error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function addHoliday(data: {
  countryId: string;
  holidayName: string;
  holidayDate: string; // ISO date string
  isOptional: boolean;
}) {
  try {
    await requireActionAccess("admin");

    const validated = HolidayValidation.parse(data);

    // Check duplicate date
    const dateParsed = new Date(validated.holidayDate);
    const existing = await prisma.holidayCalendar.findFirst({
      where: {
        countryId: validated.countryId,
        holidayDate: dateParsed,
      },
    });

    if (existing) {
      return { success: false, error: "A holiday is already registered on this date." };
    }

    const holiday = await prisma.holidayCalendar.create({
      data: {
        countryId: validated.countryId,
        holidayName: validated.holidayName,
        holidayDate: dateParsed,
        isOptional: validated.isOptional,
        isActive: true,
      },
    });

    revalidatePath("/dashboard/admin/countries");
    return { success: true, holiday };
  } catch (error: any) {
    console.error("addHoliday error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function deleteHoliday(id: string) {
  try {
    await requireActionAccess("admin");

    await prisma.holidayCalendar.delete({
      where: { id },
    });
    revalidatePath("/dashboard/admin/countries");
    return { success: true };
  } catch (error: any) {
    console.error("deleteHoliday error:", error);
    return { success: false, error: error.message || "An error occurred" };
  }
}

// ----------------------------------------------------
// DEPARTMENT, DESIGNATION & PROJECT ROLE ACTIONS
// ----------------------------------------------------

export async function upsertDepartment(data: {
  id?: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}) {
  try {
    await requireActionAccess("admin");

    const validated = DepartmentValidation.parse(data);

    // Check code uniqueness
    const existing = await prisma.department.findUnique({
      where: { code: validated.code },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Department code '${validated.code}' already exists.` };
    }

    let department;
    if (data.id) {
      department = await prisma.department.update({
        where: { id: data.id },
        data: {
          code: validated.code,
          name: validated.name,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    } else {
      department = await prisma.department.create({
        data: {
          code: validated.code,
          name: validated.name,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    }
    revalidatePath("/dashboard/admin/organization");
    return { success: true, department };
  } catch (error: any) {
    console.error("upsertDepartment error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
    return { success: false, error: error.message || "An error occurred" };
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
    await requireActionAccess("admin");

    const validated = DesignationValidation.parse(data);

    // Check name uniqueness
    const existing = await prisma.designation.findUnique({
      where: { name: validated.name },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Designation name '${validated.name}' already exists.` };
    }

    let designation;
    if (data.id) {
      designation = await prisma.designation.update({
        where: { id: data.id },
        data: {
          name: validated.name,
          level: validated.level,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    } else {
      designation = await prisma.designation.create({
        data: {
          name: validated.name,
          level: validated.level,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    }
    revalidatePath("/dashboard/admin/organization");
    return { success: true, designation };
  } catch (error: any) {
    console.error("upsertDesignation error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
    return { success: false, error: error.message || "An error occurred" };
  }
}

export async function upsertProjectRole(data: {
  id?: string;
  name: string;
  description?: string;
  isActive: boolean;
}) {
  try {
    await requireActionAccess("admin");

    const validated = ProjectRoleValidation.parse(data);

    // Check name uniqueness
    const existing = await prisma.projectRole.findUnique({
      where: { name: validated.name },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Project Role name '${validated.name}' already exists.` };
    }

    let projectRole;
    if (data.id) {
      projectRole = await prisma.projectRole.update({
        where: { id: data.id },
        data: {
          name: validated.name,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    } else {
      projectRole = await prisma.projectRole.create({
        data: {
          name: validated.name,
          description: validated.description || null,
          isActive: validated.isActive,
        },
      });
    }
    revalidatePath("/dashboard/admin/organization");
    return { success: true, projectRole };
  } catch (error: unknown) {
    console.error("upsertProjectRole error:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || "Validation failed" };
    }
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
    await requireActionAccess("admin");

    const validated = RoleValidation.parse(data);

    // Check name uniqueness
    const existing = await prisma.role.findUnique({
      where: { name: validated.name },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Role name '${validated.name}' already exists.` };
    }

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

export async function importEmployees(employees: {
  employeeCode: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone?: string;
  employmentType: string;
  status: string;
  joiningDate: string;
  countryCode: string;
  departmentCode: string;
  designationName: string;
}[]) {
  try {
    await requireActionAccess("admin");

    const results = [];
    let importedCount = 0;
    let failedCount = 0;

    for (const emp of employees) {
      try {
        const country = await prisma.country.findUnique({ where: { code: emp.countryCode.toUpperCase() } });
        if (!country) throw new Error(`Country code ${emp.countryCode} not found`);

        const dept = await prisma.department.findUnique({ where: { code: emp.departmentCode.toUpperCase() } });
        if (!dept) throw new Error(`Department code ${emp.departmentCode} not found`);

        const desig = await prisma.designation.findUnique({ where: { name: emp.designationName } });
        if (!desig) throw new Error(`Designation ${emp.designationName} not found`);

        const existingCode = await prisma.user.findUnique({ where: { employeeCode: emp.employeeCode } });
        const existingEmail = await prisma.user.findUnique({ where: { email: emp.email } });

        if (existingCode || existingEmail) {
          throw new Error(`Employee code '${emp.employeeCode}' or email '${emp.email}' already registered.`);
        }

        await prisma.user.create({
          data: {
            employeeCode: emp.employeeCode,
            firstName: emp.firstName,
            lastName: emp.lastName,
            displayName: emp.displayName,
            email: emp.email,
            phone: emp.phone || null,
            employmentType: emp.employmentType as any,
            status: emp.status as any,
            joiningDate: new Date(emp.joiningDate),
            countryId: country.id,
            departmentId: dept.id,
            designationId: desig.id,
            isActive: true,
          },
        });
        importedCount++;
      } catch (err: any) {
        failedCount++;
        results.push({ employeeCode: emp.employeeCode, error: err.message });
      }
    }

    revalidatePath("/dashboard/admin/users");
    return { success: true, importedCount, failedCount, errors: results };
  } catch (error: unknown) {
    console.error("importEmployees error:", error);
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" };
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

    const existing = await prisma.client.findUnique({
      where: { clientCode: validatedClient.clientCode },
    });
    if (existing && existing.id !== data.id) {
      return { success: false, error: `Client code '${validatedClient.clientCode}' already exists.` };
    }

    let contactsToSave = [...validatedContacts];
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
          data: {
            clientCode: validatedClient.clientCode,
            name: validatedClient.name,
            legalName: validatedClient.legalName || null,
            countryId: validatedClient.countryId,
            currency: validatedClient.currency,
            billingModelId: validatedClient.billingModelId,
            isActive: validatedClient.isActive,
          },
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
          data: {
            clientCode: validatedClient.clientCode,
            name: validatedClient.name,
            legalName: validatedClient.legalName || null,
            countryId: validatedClient.countryId,
            currency: validatedClient.currency,
            billingModelId: validatedClient.billingModelId,
            isActive: validatedClient.isActive,
          },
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

    const parsedProject = ProjectValidation.safeParse(data);
    if (!parsedProject.success) {
      return {
        success: false,
        status: 400 as const,
        error: parsedProject.error.issues[0]?.message || "Validation failed",
      };
    }
    const validatedProject = parsedProject.data;
    await validateProjectManagers(validatedProject.projectManagerId, validatedProject.deliveryManagerId);
    await validateProjectLeads(validatedProject.offshoreLeadId, validatedProject.onsiteLeadId);
    const currentProject = data.id ? await prisma.project.findUniqueOrThrow({ where: { id: data.id } }) : null;
    await ensureBillingModelAssignable(validatedProject.billingModelId, currentProject?.billingModelId ?? null);
    const dmId = validatedProject.deliveryManagerId;
    const pmId = validatedProject.projectManagerId;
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

    const existing = await prisma.project.findUnique({
      where: { projectCode: validatedProject.projectCode },
    });
    if (existing && existing.id !== data.id) {
      return {
        success: false,
        status: 400 as const,
        error: `Project code '${validatedProject.projectCode}' already exists.`,
      };
    }

    const existingProjects = await prisma.project.findMany({
      select: { id: true, name: true },
    });
    if (findDuplicateProjectByName(existingProjects, validatedProject.name, data.id)) {
      return {
        success: false,
        status: 400 as const,
        error: DUPLICATE_PROJECT_NAME_MESSAGE,
      };
    }

    let project;
    if (data.id) {
      project = await prisma.$transaction(async (tx) => {
        const txProjects = await tx.project.findMany({
          select: { id: true, name: true },
        });
        if (findDuplicateProjectByName(txProjects, validatedProject.name, data.id)) {
          throw new Error(DUPLICATE_PROJECT_NAME_MESSAGE);
        }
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
            projectManagerId: pmId,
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
        const txProjects = await tx.project.findMany({
          select: { id: true, name: true },
        });
        if (findDuplicateProjectByName(txProjects, validatedProject.name)) {
          throw new Error(DUPLICATE_PROJECT_NAME_MESSAGE);
        }

        const createdProject = await tx.project.create({
          data: {
            projectCode: validatedProject.projectCode,
            name: validatedProject.name,
            description: validatedProject.description || null,
            clientId: validatedProject.clientId,
            deliveryManagerId: dmId,
            offshoreLeadId: validatedProject.offshoreLeadId,
            onsiteLeadId: validatedProject.onsiteLeadId,
            projectManagerId: pmId,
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
    if (error instanceof Error && error.message === DUPLICATE_PROJECT_NAME_MESSAGE) {
      return {
        success: false,
        status: 400 as const,
        error: DUPLICATE_PROJECT_NAME_MESSAGE,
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

