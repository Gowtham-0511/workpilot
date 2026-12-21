import assert from "node:assert/strict";
import { test } from "node:test";

test("per-employee task grants: visibility, timesheet validation, project edits and revocation", { skip: !process.env.TASK_TEST_DATABASE_URL }, async () => {
  const url = new URL(process.env.TASK_TEST_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/task_test", "Use an isolated local task_test database.");
  process.env.DATABASE_URL = url.toString();
  const { prisma } = await import("../prisma");
  const { saveTask, syncProjectTasks } = await import("./service");
  const { validateTaskAssignments } = await import("./repository");
  const { saveMemberTaskGrants, loadMemberTaskGrants } = await import("./grantService");
  const { revokeAllocationTaskGrants } = await import("./grantRepository");
  const { employeeActivityWhere } = await import("./grantRules");
  const suffix = Date.now().toString();
  const actor = `test:${suffix}`;
  const ids: Record<string, string[]> = { country: [], department: [], designation: [], user: [], client: [], task: [], project: [] };
  try {
    const country = await prisma.country.create({ data: { code: `G${suffix.slice(-1)}`, name: `Grant test ${suffix}`, currency: "USD", timezone: "UTC", dateFormat: "yyyy-MM-dd", timeFormat: "HH:mm" } });
    ids.country.push(country.id);
    const department = await prisma.department.create({ data: { name: `Grant dept ${suffix}`, code: `GD${suffix}` } });
    ids.department.push(department.id);
    const designation = await prisma.designation.create({ data: { name: `Grant designation ${suffix}`, level: 1 } });
    ids.designation.push(designation.id);
    const makeUser = (tag: string) => prisma.user.create({ data: { employeeCode: `${tag}${suffix}`, firstName: tag, lastName: "Test", displayName: `${tag} Test`, email: `${tag}${suffix}@grant.test`, employmentType: "FULL_TIME", joiningDate: new Date(), countryId: country.id, departmentId: department.id, designationId: designation.id } });
    const [alice, bob, manager] = await Promise.all([makeUser("alice"), makeUser("bob"), makeUser("mgr")]);
    ids.user.push(alice.id, bob.id, manager.id);
    const client = await prisma.client.create({ data: { countryId: country.id, clientCode: `GT-${suffix}`, name: "Grant test", currency: "USD", billingModelId: "billing_model_internal" } });
    ids.client.push(client.id);
    const [shared, extra] = await Promise.all([
      saveTask({ name: `Shared ${suffix}`, billingType: "BILLABLE", description: "", isDefault: false, isActive: true }, actor),
      saveTask({ name: `Extra ${suffix}`, billingType: "NON_BILLABLE", description: "", isDefault: false, isActive: true }, actor),
    ]);
    ids.task.push(shared.id, extra.id);
    const project = await prisma.project.create({ data: { projectCode: `G-${suffix}`, name: `Grant project ${suffix}`, clientId: client.id, billingModelId: "billing_model_internal", startDate: new Date(), status: "ACTIVE" } });
    ids.project.push(project.id);
    await prisma.$transaction((tx) => syncProjectTasks(tx, project.id, { taskIds: [shared.id] }, true, actor));
    const allocate = (employeeId: string) => prisma.employeeAllocation.create({ data: { employeeId, projectId: project.id, reportingManagerId: manager.id, allocationPercentage: 100, allocationStatus: "PROJECT", startDate: new Date() } });
    const [aliceAlloc] = await Promise.all([allocate(alice.id), allocate(bob.id)]);
    const visibleTaskIds = async (employeeId: string) => (await prisma.projectActivity.findMany({ where: employeeActivityWhere(employeeId, [project.id]), select: { taskId: true } })).map((a) => a.taskId).sort();

    const result = await saveMemberTaskGrants({ allocationId: aliceAlloc.id, taskIds: [extra.id, shared.id] }, actor);
    assert.deepEqual(result.grantedTaskIds, [extra.id]);
    assert.deepEqual(result.alreadyOnProject, [shared.id]);
    assert.deepEqual(await visibleTaskIds(alice.id), [shared.id, extra.id].sort(), "Alice sees project task plus her extra task");
    assert.deepEqual(await visibleTaskIds(bob.id), [shared.id], "Bob sees only the project task");
    assert.deepEqual((await loadMemberTaskGrants({ allocationId: aliceAlloc.id })).grantedTaskIds, [extra.id]);

    const extraActivity = await prisma.projectActivity.findUniqueOrThrow({ where: { projectId_taskId: { projectId: project.id, taskId: extra.id } } });
    assert.equal(extraActivity.isProjectWide, false);
    const entry = { projectId: project.id, projectActivityId: extraActivity.id, billingType: "NON_BILLABLE" as const, hours: 2 };
    await prisma.$transaction((tx) => validateTaskAssignments(tx, alice.id, [entry]));
    await assert.rejects(prisma.$transaction((tx) => validateTaskAssignments(tx, bob.id, [entry])), /not assigned to you/);

    // Editing the project's tasks must not drop Alice's extra task, nor expose it to Bob.
    await prisma.$transaction((tx) => syncProjectTasks(tx, project.id, { taskIds: [shared.id] }, false, actor));
    assert.deepEqual(await visibleTaskIds(bob.id), [shared.id]);
    // Promoting the task to the whole project, then removing it again, keeps Alice's grant.
    await prisma.$transaction((tx) => syncProjectTasks(tx, project.id, { taskIds: [shared.id, extra.id] }, false, actor));
    assert.deepEqual(await visibleTaskIds(bob.id), [shared.id, extra.id].sort());
    await prisma.$transaction((tx) => syncProjectTasks(tx, project.id, { taskIds: [shared.id] }, false, actor));
    assert.deepEqual(await visibleTaskIds(bob.id), [shared.id]);
    assert.deepEqual(await visibleTaskIds(alice.id), [shared.id, extra.id].sort());

    // Revoking retires the restricted activity once nobody holds a grant.
    await saveMemberTaskGrants({ allocationId: aliceAlloc.id, taskIds: [] }, actor);
    assert.deepEqual(await visibleTaskIds(alice.id), [shared.id]);
    assert.equal((await prisma.projectActivity.findUniqueOrThrow({ where: { id: extraActivity.id } })).isActive, false);

    // Re-granting re-uses the activity; leaving the project revokes it.
    await saveMemberTaskGrants({ allocationId: aliceAlloc.id, taskIds: [extra.id] }, actor);
    assert.equal((await prisma.projectActivity.findUniqueOrThrow({ where: { id: extraActivity.id } })).isActive, true);
    assert.equal(await prisma.$transaction((tx) => revokeAllocationTaskGrants(tx, aliceAlloc.id)), 1);
    assert.deepEqual(await visibleTaskIds(alice.id), [shared.id]);
    assert.ok(await prisma.auditLog.count({ where: { userId: actor, entity: "EmployeeAllocationTask" } }) >= 2);
  } finally {
    await prisma.employeeAllocation.deleteMany({ where: { employeeId: { in: ids.user } } }); // cascades grants
    await prisma.project.deleteMany({ where: { id: { in: ids.project } } }); // cascades activities
    await prisma.task.deleteMany({ where: { id: { in: ids.task } } });
    await prisma.client.deleteMany({ where: { id: { in: ids.client } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.user } } });
    await prisma.designation.deleteMany({ where: { id: { in: ids.designation } } });
    await prisma.department.deleteMany({ where: { id: { in: ids.department } } });
    await prisma.country.deleteMany({ where: { id: { in: ids.country } } });
    await prisma.auditLog.deleteMany({ where: { userId: actor } });
    await prisma.$disconnect();
  }
});
