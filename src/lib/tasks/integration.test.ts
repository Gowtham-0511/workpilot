import assert from "node:assert/strict";
import { test } from "node:test";

test("reusable task persistence, project defaults, permissions and timesheet assignment integrity", { skip: !process.env.TASK_TEST_DATABASE_URL }, async () => {
  const url = new URL(process.env.TASK_TEST_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/task_test", "Use an isolated local task_test database.");
  process.env.DATABASE_URL = url.toString();
  const { prisma } = await import("../prisma");
  const { saveTask, syncProjectTasks, assignDeliveryProjectTask } = await import("./service");
  const { validateTaskAssignments } = await import("./repository");
  const suffix = Date.now().toString();
  const actor = `test:${suffix}`;
  const taskIds: string[] = [];
  const projectIds: string[] = [];
  let countryId: string | undefined;
  let clientId: string | undefined;
  try {
    const country = await prisma.country.create({ data: { code: "XT", name: "Task test", currency: "USD", timezone: "UTC", dateFormat: "yyyy-MM-dd", timeFormat: "HH:mm" } });
    countryId = country.id;
    const client = await prisma.client.create({ data: { countryId, clientCode: `TEST-${suffix}`, name: "Test", currency: "USD", billingModelId: "billing_model_internal" } });
    clientId = client.id;
    const task = await saveTask({ name: `Exploration ${suffix}`, billingType: "BILLABLE", description: "Shared task", isDefault: true, isActive: true }, actor);
    taskIds.push(task.id);
    await assert.rejects(saveTask({ name: `  EXPLORATION   ${suffix} `, billingType: "BILLABLE", description: "", isDefault: false, isActive: true }, actor));
    for (let index = 0; index < 5; index++) {
      const project = await prisma.project.create({ data: { projectCode: `${suffix}-${index}`, name: "Test project", clientId, billingModelId: "billing_model_internal", startDate: new Date(), status: "ACTIVE" } });
      projectIds.push(project.id);
      await prisma.$transaction((tx) => syncProjectTasks(tx, project.id, { taskIds: [task.id], includeDefaultTasks: true }, true, actor));
    }
    assert.equal(await prisma.task.count({ where: { id: task.id } }), 1);
    assert.equal(await prisma.projectActivity.count({ where: { taskId: task.id } }), 5);
    const projectId = projectIds[0];
    const original = await prisma.projectActivity.findUniqueOrThrow({ where: { projectId_taskId: { projectId, taskId: task.id } } });
    await prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: [], includeDefaultTasks: false }, true, actor));
    assert.equal(await prisma.projectActivity.count({ where: { projectId, isActive: true } }), 0);
    await prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: [task.id], includeDefaultTasks: false }, false, actor));
    assert.equal((await prisma.projectActivity.findUniqueOrThrow({ where: { id: original.id } })).isActive, true);
    await assert.rejects(prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: ["missing"] }, false, actor)));
    assert.equal((await prisma.projectActivity.findUniqueOrThrow({ where: { id: original.id } })).isActive, true, "Failed assignment must roll back removals");
    await assert.rejects(assignDeliveryProjectTask({ projectId, taskId: task.id }, actor), /projects you manage/);
    await assert.rejects(prisma.$transaction((tx) => validateTaskAssignments(tx, actor, [{ projectId: projectIds[1], projectActivityId: original.id, billingType: "BILLABLE", hours: 1 }])), /does not belong/);
    await prisma.$transaction((tx) => validateTaskAssignments(tx, actor, [{ projectId, projectActivityId: original.id, billingType: "BILLABLE", hours: 1 }]));
    await saveTask({ id: task.id, name: task.name, billingType: "NON_BILLABLE", description: "Internal work", isDefault: true, isActive: true }, actor);
    assert.equal((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).billingType, "NON_BILLABLE");
    await assert.rejects(prisma.$transaction((tx) => validateTaskAssignments(tx, actor, [{ projectId, projectActivityId: original.id, billingType: "BILLABLE", hours: 1 }])), /Billing type must match/);
    await prisma.$transaction((tx) => validateTaskAssignments(tx, actor, [{ projectId, projectActivityId: original.id, billingType: "NON_BILLABLE", hours: 1 }]));
    await saveTask({ id: task.id, name: task.name, billingType: "BILLABLE", description: "Updated", isDefault: false, isActive: false }, actor);
    assert.equal(await prisma.projectActivity.count({ where: { taskId: task.id, isActive: true } }), 5, "Catalog defaults must not rewrite existing assignments");
    await assert.rejects(prisma.$transaction((tx) => validateTaskAssignments(tx, actor, [{ projectId, projectActivityId: original.id, billingType: "BILLABLE", hours: 1 }])), /inactive/);
    await prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: [task.id] }, false, actor));
    await prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: [] }, false, actor));
    await assert.rejects(prisma.$transaction((tx) => syncProjectTasks(tx, projectId, { taskIds: [task.id] }, false, actor)), /no longer active/);
  } finally {
    await prisma.project.deleteMany({ where: { id: { in: projectIds } } });
    await prisma.task.deleteMany({ where: { id: { in: taskIds } } });
    if (clientId) await prisma.client.delete({ where: { id: clientId } });
    if (countryId) await prisma.country.delete({ where: { id: countryId } });
    await prisma.auditLog.deleteMany({ where: { userId: actor } });
    await prisma.$disconnect();
  }
});
