import "dotenv/config";
import { prisma } from "../../src/lib/prisma";
import { normalizeTaskName, taskNameKey } from "../../src/lib/tasks/rules";

// Preview by default. Run during a maintenance window after the schema migration.
async function main() {
  const apply = process.argv.includes("--apply");
  const activities = await prisma.projectActivity.findMany({ where: { taskId: null }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  console.log(`${apply ? "Backfilling" : "Preview:"} ${activities.length} legacy project activities.`);
  if (!apply) {
    console.log(`${new Set(activities.map((activity) => taskNameKey(activity.name))).size} distinct normalized task names. No data changed. Pass --apply to migrate.`);
    return;
  }
  for (const activity of activities) {
    await prisma.$transaction(async (tx) => {
      const current = await tx.projectActivity.findUnique({ where: { id: activity.id } });
      if (!current || current.taskId) return;
      const name = normalizeTaskName(current.name);
      if (!name) throw new Error(`Activity ${current.id} has an empty name; correct it before retrying.`);
      const task = await tx.task.upsert({ where: { nameKey: taskNameKey(name) }, create: { name, nameKey: taskNameKey(name), description: current.description }, update: {} });
      const existing = await tx.projectActivity.findUnique({ where: { projectId_taskId: { projectId: current.projectId, taskId: task.id } } });
      if (existing) {
        // Preserve every timesheet entry and its hours; consolidate only its assignment reference.
        await tx.timesheetEntry.updateMany({ where: { projectActivityId: current.id }, data: { projectActivityId: existing.id } });
        await tx.projectActivity.update({ where: { id: existing.id }, data: { isActive: existing.isActive || current.isActive } });
        await tx.projectActivity.delete({ where: { id: current.id } });
      } else {
        await tx.projectActivity.update({ where: { id: current.id }, data: { taskId: task.id } });
      }
      await tx.auditLog.create({ data: { userId: "system:reusable-task-migration", entity: "ProjectTasks", entityId: current.projectId, action: "MIGRATE", oldValue: { activityId: current.id, name: current.name, description: current.description }, newValue: { taskId: task.id, activityId: existing?.id ?? current.id } } });
    });
  }
  console.log("Backfill complete. Existing hours are retained; no defaults were invented.");
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Backfill failed."); process.exitCode = 1; }).finally(() => prisma.$disconnect());
