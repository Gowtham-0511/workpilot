import { Prisma } from "../generated/prisma";
import { prisma } from "./prisma";

/**
 * Resolve the reporting manager an employee's allocation should point to.
 *
 * Order of preference:
 *   1. The employee's active org line manager (most recent EmployeeReporting).
 *   2. A TMG / Admin user (fallback when no explicit reporting line exists).
 *   3. The employee themselves (last resort, so the field is never null).
 *
 * This is the single source of truth for both write paths (assigning DMs and
 * members) and read-time display fallbacks, so an employee's allocation never
 * shows them as their own reporting manager when a real manager exists.
 *
 * Accepts either the shared client or a transaction client so it can run inside
 * an existing `prisma.$transaction`.
 */
export async function resolveReportingManagerId(
  client: Prisma.TransactionClient | typeof prisma,
  employeeId: string
): Promise<string> {
  const reporting = await client.employeeReporting.findFirst({
    where: { employeeId, isActive: true },
    orderBy: { effectiveFrom: "desc" },
  });
  if (reporting?.managerId) return reporting.managerId;

  const fallbackMgr = await client.user.findFirst({
    where: {
      isActive: true,
      userRoles: { some: { role: { name: { in: ["TMG", "Admin"] } } } },
    },
  });
  return fallbackMgr?.id ?? employeeId;
}
