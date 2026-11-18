"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "../generated/prisma";
import { z } from "zod";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import {
  publishWorkflow,
  assignWorkflow,
  setWorkflowActive,
  duplicateWorkflow,
} from "../lib/workflows/service";

async function run(action: (actorId: string) => Promise<unknown>) {
  try {
    const user = await requireActionAccess("finance");
    await action(user.id);
    for (const path of [
      "/dashboard/finance/workflows",
      "/dashboard/finance/projects",
      "/dashboard/finance/allocations",
    ]) {
      revalidatePath(path);
    }
    return { success: true as const };
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false as const,
        error:
          "A workflow with this name or version already exists. Choose another name or reload before publishing.",
      };
    }
    return {
      success: false as const,
      error:
        error instanceof z.ZodError
          ? error.issues[0]?.message ?? "Check the workflow rules."
          : error instanceof Error
            ? error.message
            : "Unable to save workflow.",
    };
  }
}

export async function publishApprovalWorkflow(input: unknown) {
  return run((actorId) => publishWorkflow(input, actorId));
}

export async function assignApprovalWorkflow(input: unknown) {
  return run((actorId) => assignWorkflow(input, actorId));
}

export async function toggleApprovalWorkflow(id: string, active: boolean) {
  return run((actorId) => setWorkflowActive(id, active, actorId));
}

export async function duplicateApprovalWorkflow(id: string) {
  return run((actorId) => duplicateWorkflow(id, actorId));
}
