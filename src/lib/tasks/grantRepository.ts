import { prisma } from "../prisma";
import { AllocationStatus, type Prisma } from "../../generated/prisma";
import { planGrantChanges } from "./grantRules";

export interface MemberTaskOption {
  id: string;
  name: string;
  billingType: "BILLABLE" | "NON_BILLABLE";
}

export interface MemberTaskGrants {
  allocationId: string;
  employeeName: string;
  projectName: string;
  projectTasks: MemberTaskOption[];
  grantedTaskIds: string[];
  catalog: MemberTaskOption[];
}

const taskSelect = { id: true, name: true, billingType: true } as const;

async function findProjectAllocation(tx: Prisma.TransactionClient, allocationId: string) {
  const allocation = await tx.employeeAllocation.findFirst({
    where: { id: allocationId, isActive: true, allocationStatus: AllocationStatus.PROJECT, projectId: { not: null } },
    select: { id: true, employeeId: true, projectId: true, employee: { select: { displayName: true } }, project: { select: { name: true } } },
  });
  if (!allocation?.projectId) throw new Error("Extra tasks can only be given on an active project allocation.");
  return { ...allocation, projectId: allocation.projectId };
}

async function projectWideTasks(tx: Prisma.TransactionClient, projectId: string) {
  const rows = await tx.projectActivity.findMany({
    where: { projectId, isActive: true, isProjectWide: true, task: { isActive: true } },
    select: { task: { select: taskSelect } },
    orderBy: { name: "asc" },
  });
  return rows.flatMap((row) => (row.task ? [row.task] : []));
}

async function activeGrants(tx: Prisma.TransactionClient, allocationId: string) {
  return tx.employeeAllocationTask.findMany({
    where: { employeeAllocationId: allocationId, isActive: true },
    select: { id: true, projectActivityId: true, projectActivity: { select: { taskId: true } } },
  });
}

export async function readMemberTaskGrants(allocationId: string): Promise<MemberTaskGrants> {
  const allocation = await findProjectAllocation(prisma, allocationId);
  const [projectTasks, grants, catalog] = await Promise.all([
    projectWideTasks(prisma, allocation.projectId),
    activeGrants(prisma, allocationId),
    prisma.task.findMany({ where: { isActive: true }, select: taskSelect, orderBy: { name: "asc" } }),
  ]);
  return {
    allocationId,
    employeeName: allocation.employee.displayName,
    projectName: allocation.project?.name ?? "",
    projectTasks,
    grantedTaskIds: grants.flatMap((grant) => (grant.projectActivity.taskId ? [grant.projectActivity.taskId] : [])),
    catalog,
  };
}

/** Finds or creates the project's activity for a task, visible only to granted employees unless already project-wide. */
async function ensureRestrictedActivity(tx: Prisma.TransactionClient, projectId: string, taskId: string) {
  const task = await tx.task.findFirst({ where: { id: taskId, isActive: true } });
  if (!task) throw new Error("A selected task is no longer active. Refresh and select again.");
  const existing = await tx.projectActivity.findUnique({ where: { projectId_taskId: { projectId, taskId } } });
  if (existing?.isActive) return existing;
  return tx.projectActivity.upsert({
    where: { projectId_taskId: { projectId, taskId } },
    create: { projectId, taskId, name: task.name, description: task.description, isProjectWide: false },
    update: { isActive: true, isProjectWide: false, name: task.name, description: task.description },
  });
}

/** Deactivates a restricted activity once nobody holds an active grant for it. Logged hours keep their reference. */
export async function retireUnusedRestrictedActivities(tx: Prisma.TransactionClient, activityIds: readonly string[]) {
  if (activityIds.length === 0) return;
  await tx.projectActivity.updateMany({
    where: { id: { in: [...activityIds] }, isProjectWide: false, employeeGrants: { none: { isActive: true } } },
    data: { isActive: false },
  });
}

export async function replaceMemberTaskGrants(allocationId: string, taskIds: readonly string[], actorId: string) {
  return prisma.$transaction(async (tx) => {
    const allocation = await findProjectAllocation(tx, allocationId);
    const [wide, grants] = await Promise.all([projectWideTasks(tx, allocation.projectId), activeGrants(tx, allocationId)]);
    const grantByTask = new Map(grants.flatMap((grant) => (grant.projectActivity.taskId ? [[grant.projectActivity.taskId, grant] as const] : [])));
    const plan = planGrantChanges([...grantByTask.keys()], taskIds, wide.map((task) => task.id));

    for (const taskId of plan.grant) {
      const activity = await ensureRestrictedActivity(tx, allocation.projectId, taskId);
      await tx.employeeAllocationTask.upsert({
        where: { employeeAllocationId_projectActivityId: { employeeAllocationId: allocationId, projectActivityId: activity.id } },
        create: { employeeAllocationId: allocationId, projectActivityId: activity.id },
        update: { isActive: true },
      });
    }
    const revoked = plan.revoke.flatMap((taskId) => {
      const grant = grantByTask.get(taskId);
      return grant ? [grant] : [];
    });
    if (revoked.length > 0) {
      await tx.employeeAllocationTask.updateMany({ where: { id: { in: revoked.map((grant) => grant.id) } }, data: { isActive: false } });
      await retireUnusedRestrictedActivities(tx, revoked.map((grant) => grant.projectActivityId));
    }

    const finalTaskIds = [...grantByTask.keys()].filter((id) => !plan.revoke.includes(id)).concat(plan.grant);
    if (plan.grant.length > 0 || plan.revoke.length > 0) {
      await tx.auditLog.create({
        data: {
          userId: actorId,
          entity: "EmployeeAllocationTask",
          entityId: allocationId,
          action: "UPDATE",
          oldValue: { employeeId: allocation.employeeId, projectId: allocation.projectId, taskIds: [...grantByTask.keys()] },
          newValue: { employeeId: allocation.employeeId, projectId: allocation.projectId, taskIds: finalTaskIds, granted: plan.grant, revoked: plan.revoke },
        },
      });
    }
    return { grantedTaskIds: finalTaskIds, alreadyOnProject: plan.alreadyOnProject };
  });
}

/** Revokes every grant on an allocation, e.g. when the member leaves the project. */
export async function revokeAllocationTaskGrants(tx: Prisma.TransactionClient, allocationId: string) {
  const grants = await tx.employeeAllocationTask.findMany({ where: { employeeAllocationId: allocationId, isActive: true }, select: { id: true, projectActivityId: true } });
  if (grants.length === 0) return 0;
  await tx.employeeAllocationTask.updateMany({ where: { id: { in: grants.map((grant) => grant.id) } }, data: { isActive: false } });
  await retireUnusedRestrictedActivities(tx, grants.map((grant) => grant.projectActivityId));
  return grants.length;
}
