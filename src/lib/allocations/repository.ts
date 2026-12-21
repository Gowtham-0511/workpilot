import { prisma } from "../prisma";
import { AllocationStatus } from "../../generated/prisma";
import { eligibleManagerUserWhere } from "../projects/repository";

export async function findProjectsWithAllocations() {
  return prisma.project.findMany({
    where: { isActive: true },
    include: {
      client: { select: { id: true, name: true, clientCode: true } },
      deliveryManager: { select: { id: true, displayName: true, email: true } },
      projectManager: { select: { id: true, displayName: true, email: true } },
      approvalWorkflow: { select: { id: true, name: true, isActive: true } },
      members: {
        where: { isActive: true },
        include: {
          user: { select: { displayName: true, email: true } },
          projectRole: { select: { name: true } },
        },
      },
      allocations: {
        where: { isActive: true, allocationStatus: AllocationStatus.PROJECT },
        select: {
          id: true,
          employeeId: true,
          allocationPercentage: true,
          approvalWorkflowId: true,
          startDate: true,
          endDate: true,
          _count: { select: { taskGrants: { where: { isActive: true } } } },
        },
      },
    },
    orderBy: { projectCode: "asc" },
  });
}

export async function findEmployeesWithAllocations() {
  const [allocations, allUsers] = await Promise.all([
    prisma.employeeAllocation.findMany({
      where: { isActive: true },
      include: {
        project: { select: { id: true, name: true, projectCode: true } },
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true, displayName: true },
        },
      },
      orderBy: { allocationPercentage: "desc" },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeCode: true,
        displayName: true,
        country: { select: { code: true, name: true } },
      },
      orderBy: { displayName: "asc" },
    }),
  ]);

  return { allocations, allUsers };
}

export async function findAssignableUsers() {
  return prisma.user.findMany({
    where: { isActive: true },
    orderBy: { displayName: "asc" },
    select: {
      id: true,
      displayName: true,
      firstName: true,
      lastName: true,
      employeeCode: true,
      country: { select: { code: true, name: true } },
    },
  });
}

export async function findEligibleDeliveryManagers() {
  return prisma.user.findMany({
    where: eligibleManagerUserWhere,
    orderBy: { displayName: "asc" },
    select: {
      id: true,
      displayName: true,
      email: true,
    },
  });
}

export async function findProjectRoles() {
  return prisma.projectRole.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function findWorkflowsForAllocations() {
  return prisma.projectApprovalWorkflow.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
      versions: {
        orderBy: { version: "desc" },
        take: 1,
        select: { version: true, rules: true },
      },
    },
    orderBy: { name: "asc" },
  });
}

