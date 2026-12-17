import { Prisma } from "../generated/prisma";
import { resolveNextApproverId } from "./approvals/routing";
import { prisma } from "./prisma";

/**
 * Resolve the reporting manager an employee's allocation should point to.
 *
 * Order of preference:
 *   1. The employee's active org line manager (walking up if self/inactive).
 *   2. An active Admin / HR user (never the employee themselves).
 *   3. The employee themselves only if the database has no other eligible user
 *      (last-resort safeguard because the DB column is non-nullable).
 */
export async function resolveReportingManagerId(
  client: Prisma.TransactionClient | typeof prisma,
  employeeId: string
): Promise<string> {
  const resolved = await resolveNextApproverId(client, employeeId);
  return resolved ?? employeeId;
}
