import { prisma } from "../prisma";

export async function readDeliveryReport(managerId: string) {
  const projects = await prisma.project.findMany({
    where: { deliveryManagerId: managerId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const projectIds = projects.map((project) => project.id);
  const [allocations, entries] = await Promise.all([
    prisma.employeeAllocation.findMany({
      where: { projectId: { in: projectIds }, isActive: true, allocationStatus: "PROJECT", employee: { isActive: true } },
      include: { employee: { include: { designation: true } }, project: true },
      orderBy: { startDate: "asc" },
    }),
    prisma.timesheetEntry.findMany({
      where: { projectId: { in: projectIds }, isActive: true, day: { isActive: true, timesheet: { isActive: true } } },
      include: { projectActivity: true, project: true, day: { include: { timesheet: { include: { employee: true } } } } },
      orderBy: { day: { workDate: "desc" } },
    }),
  ]);
  return { projects, allocations, entries };
}
