import type { Prisma } from "../../generated/prisma";
import { prisma } from "../prisma";
import type { EmployeeStatusChange } from "./rules";

export async function updateEmployeeStatusRecord(input: EmployeeStatusChange) {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.user.findUniqueOrThrow({ where: { id: input.userId }, select: { joiningDate: true } });
    const exitDate = input.isActive ? null : new Date(`${input.exitDate}T00:00:00.000Z`);
    if (!input.isActive && input.exitDate < employee.joiningDate.toISOString().slice(0, 10)) {
      throw new Error("Exit date cannot be before the employee's joining date.");
    }
    const user = await tx.user.update({
      where: { id: input.userId },
      data: { isActive: input.isActive, status: input.isActive ? "ACTIVE" : "INACTIVE", exitDate },
      select: { exitDate: true },
    });
    if (!input.isActive) {
      await tx.employeeReporting.updateMany({
        where: { employeeId: input.userId, isActive: true },
        data: { isActive: false, effectiveTo: new Date() },
      });
    }
    return user;
  });
}

export async function findUsersForDirectory() {
  return prisma.user.findMany({
    include: {
      country: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
      department: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
      designation: {
        select: {
          id: true,
          name: true,
          level: true,
        },
      },
      userRoles: {
        select: {
          role: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      employeeReporting: {
        where: {
          isActive: true,
          reportingType: "ORGANIZATION",
        },
        include: {
          manager: {
            select: {
              id: true,
              displayName: true,
              employeeCode: true,
              email: true,
            },
          },
        },
      },
    },
    orderBy: [{ displayName: "asc" }, { employeeCode: "asc" }],
  });
}

export async function findActiveCountries() {
  return prisma.country.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
    },
    orderBy: { name: "asc" },
  });
}

export async function findActiveDepartments() {
  return prisma.department.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
    },
    orderBy: { name: "asc" },
  });
}

export async function findActiveDesignations() {
  return prisma.designation.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      level: true,
    },
    orderBy: { level: "asc" },
  });
}

export async function findActiveRoles() {
  return prisma.role.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
    },
    orderBy: { name: "asc" },
  });
}


export function findOrganizationReportingHistory(employeeId: string) {
  return prisma.employeeReporting.findMany({
    where: { employeeId, reportingType: "ORGANIZATION" },
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    select: {
      id: true,
      effectiveFrom: true,
      effectiveTo: true,
      isActive: true,
      manager: { select: { displayName: true, employeeCode: true } },
    },
  });
}

export function findActiveOrganizationReporting(db: Prisma.TransactionClient, employeeId: string) {
  return db.employeeReporting.findMany({
    where: { employeeId, reportingType: "ORGANIZATION", isActive: true },
    select: { managerId: true },
  });
}

export async function replaceOrganizationReporting(
  db: Prisma.TransactionClient,
  actorId: string,
  employeeId: string,
  previousManagerIds: string[],
  managerId: string | null,
) {
  const effectiveFrom = new Date();
  await db.employeeReporting.updateMany({
    where: { employeeId, reportingType: "ORGANIZATION", isActive: true },
    data: { isActive: false, effectiveTo: effectiveFrom },
  });

  if (managerId) {
    await db.employeeReporting.create({
      data: { employeeId, managerId, reportingType: "ORGANIZATION", effectiveFrom },
    });
  }

  await db.auditLog.create({
    data: {
      userId: actorId,
      entity: "User",
      entityId: employeeId,
      action: "UPDATE_REPORTING_MANAGER",
      oldValue: { managerIds: previousManagerIds },
      newValue: { managerId, effectiveFrom: effectiveFrom.toISOString() },
    },
  });
}
