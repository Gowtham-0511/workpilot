import "dotenv/config";
import { PrismaClient } from "../../src/generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { resolveReportingManagerId } from "../../src/lib/reportingManager";

/**
 * One-time data heal: fix employee allocations whose `reportingManagerId` points
 * at the employee themselves (legacy rows created before reporting-manager
 * normalization existed). Each such row is repointed to the employee's resolved
 * org line manager, so the allocation card stops showing an employee reporting
 * to themselves and agrees with the timesheet approver.
 *
 * Idempotent: rows already pointing at a real manager are left untouched, and
 * rows that can only resolve to the employee themselves (no manager exists) are
 * skipped rather than rewritten.
 *
 * Run with:  npx tsx prisma/scripts/healAllocationReportingManagers.ts
 */

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const selfReferential = await prisma.employeeAllocation.findMany({
    where: { isActive: true },
    select: { id: true, employeeId: true, reportingManagerId: true },
  });

  const toHeal = selfReferential.filter(
    (a) => a.reportingManagerId === a.employeeId
  );

  console.log(
    `Found ${toHeal.length} active allocation(s) where the employee is their own reporting manager.`
  );

  // Cache resolution per employee so we don't recompute for multiple rows.
  const resolvedByEmployee = new Map<string, string>();
  let healed = 0;
  let skipped = 0;

  for (const alloc of toHeal) {
    let resolvedId = resolvedByEmployee.get(alloc.employeeId);
    if (!resolvedId) {
      resolvedId = await resolveReportingManagerId(prisma, alloc.employeeId);
      resolvedByEmployee.set(alloc.employeeId, resolvedId);
    }

    if (resolvedId === alloc.employeeId) {
      skipped++;
      console.warn(
        `  ⚠ allocation ${alloc.id}: no real manager resolved for employee ${alloc.employeeId}; left unchanged.`
      );
      continue;
    }

    await prisma.employeeAllocation.update({
      where: { id: alloc.id },
      data: { reportingManagerId: resolvedId },
    });
    healed++;
  }

  console.log(`✓ Healed ${healed} allocation(s); skipped ${skipped}.`);
}

main()
  .catch((e) => {
    console.error("Error healing allocation reporting managers:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
