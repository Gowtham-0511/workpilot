import type { Prisma } from "../../generated/prisma";
import {
  findActiveOrganizationReporting,
  replaceOrganizationReporting,
  findOrganizationReportingHistory,
  updateEmployeeStatusRecord,
  findUsersForDirectory,
  findActiveCountries,
  findActiveDepartments,
  findActiveDesignations,
  findActiveRoles,
} from "./repository";
import { employeeStatusChangeSchema, type EmployeeStatusChange } from "./rules";

export async function changeEmployeeStatus(input: EmployeeStatusChange) {
  const result = employeeStatusChangeSchema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return updateEmployeeStatusRecord(result.data);
}
import type {
  EnrichedUser,
  EnrichedCountry,
  EnrichedDepartment,
  EnrichedDesignation,
  EnrichedRole,
  UserTelemetryMetrics,
} from "./rules";

export async function loadUsersWorkspaceData(): Promise<{
  users: EnrichedUser[];
  countries: EnrichedCountry[];
  departments: EnrichedDepartment[];
  designations: EnrichedDesignation[];
  roles: EnrichedRole[];
  metrics: UserTelemetryMetrics;
}> {
  const [rawUsers, countries, departments, designations, roles] =
    await Promise.all([
      findUsersForDirectory(),
      findActiveCountries(),
      findActiveDepartments(),
      findActiveDesignations(),
      findActiveRoles(),
    ]);

  const users: EnrichedUser[] = rawUsers.map((u) => {
    const activeReporting = u.employeeReporting[0];
    const reportingManager = activeReporting?.manager
      ? {
          id: activeReporting.manager.id,
          displayName: activeReporting.manager.displayName,
          employeeCode: activeReporting.manager.employeeCode,
          email: activeReporting.manager.email,
        }
      : null;

    return {
      id: u.id,
      employeeCode: u.employeeCode,
      firstName: u.firstName,
      lastName: u.lastName,
      displayName: u.displayName || `${u.firstName} ${u.lastName}`,
      email: u.email,
      phone: u.phone,
      employmentType: u.employmentType,
      status: u.status,
      joiningDate: u.joiningDate ? u.joiningDate.toISOString() : "",
      exitDate: u.exitDate ? u.exitDate.toISOString() : null,
      isActive: u.isActive,
      canManageProjects: u.canManageProjects,
      countryId: u.countryId,
      country: u.country,
      departmentId: u.departmentId,
      department: u.department,
      designationId: u.designationId,
      designation: u.designation,
      userRoles: u.userRoles.map((ur) => ({
        role: {
          id: ur.role.id,
          name: ur.role.name,
        },
      })),
      reportingManager,
      createdAt: u.createdAt ? u.createdAt.toISOString() : undefined,
      updatedAt: u.updatedAt ? u.updatedAt.toISOString() : undefined,
    };
  });

  const totalHeadcount = users.length;
  const activeCount = users.filter(
    (u) => u.isActive && u.status === "ACTIVE"
  ).length;
  const onLeaveCount = users.filter((u) => u.status === "ON_LEAVE").length;
  const inactiveCount = users.filter(
    (u) => !u.isActive || u.status === "TERMINATED" || u.status === "INACTIVE"
  ).length;
  const activeRatePercent =
    totalHeadcount > 0 ? Math.round((activeCount / totalHeadcount) * 100) : 0;

  const assignedManagerCount = users.filter(
    (u) => Boolean(u.reportingManager)
  ).length;
  const unassignedManagerCount = totalHeadcount - assignedManagerCount;
  const managerCoveragePercent =
    totalHeadcount > 0
      ? Math.round((assignedManagerCount / totalHeadcount) * 100)
      : 0;

  const metrics: UserTelemetryMetrics = {
    totalHeadcount,
    activeCount,
    onLeaveCount,
    inactiveCount,
    activeRatePercent,
    countriesCount: new Set(users.map((u) => u.countryId).filter(Boolean)).size,
    departmentsCount: new Set(users.map((u) => u.departmentId).filter(Boolean)).size,
    designationsCount: new Set(users.map((u) => u.designationId).filter(Boolean)).size,
    assignedManagerCount,
    unassignedManagerCount,
    managerCoveragePercent,
  };

  return {
    users,
    countries,
    departments,
    designations,
    roles,
    metrics,
  };
}


export async function setOrganizationReportingManager(
  db: Prisma.TransactionClient,
  actorId: string,
  employeeId: string,
  managerId: string | null,
) {
  if (employeeId === managerId) {
    throw new Error("An employee cannot be their own reporting manager.");
  }

  const active = await findActiveOrganizationReporting(db, employeeId);
  if (active.length === 0 && managerId === null) return;
  if (active.length === 1 && active[0].managerId === managerId) return;
  await replaceOrganizationReporting(db, actorId, employeeId, active.map((row) => row.managerId), managerId);
}

export function loadReportingManagerHistory(employeeId: string) {
  return findOrganizationReportingHistory(employeeId);
}
