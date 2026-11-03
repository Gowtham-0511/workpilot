"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import { saveTask } from "../lib/tasks/service";
import { Prisma } from "../generated/prisma";

export async function upsertTask(input: unknown) {
  try {
    const user = await requireActionAccess("finance");
    await saveTask(input, user.id);
    revalidatePath("/dashboard", "layout");
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) return { success: false as const, error: error.issues[0]?.message ?? "Check the task details." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { success: false as const, error: "A task with this name already exists. Use the existing task." };
    if (error instanceof Error && ["Unauthorized", "Forbidden"].includes(error.message)) {
      return { success: false as const, error: "You need Finance or Admin access to save tasks." };
    }
    console.error("upsertTask failed:", error);
    return { success: false as const, error: "Unable to save this task. Please try again." };
  }
}
