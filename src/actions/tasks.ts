"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import {
  deleteTaskOrDeactivateService,
  saveTask,
  toggleTaskActiveService,
  toggleTaskDefaultService,
} from "../lib/tasks/service";
import { Prisma } from "../generated/prisma";

export async function upsertTask(input: unknown) {
  try {
    const user = await requireActionAccess("finance");
    await saveTask(input, user.id);
    revalidatePath("/dashboard/finance/tasks");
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

export async function toggleTaskActive(taskId: string) {
  try {
    const user = await requireActionAccess("finance");
    await toggleTaskActiveService(taskId, user.id);
    revalidatePath("/dashboard/finance/tasks");
    revalidatePath("/dashboard", "layout");
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof Error && ["Unauthorized", "Forbidden"].includes(error.message)) {
      return { success: false as const, error: "You need Finance or Admin access to modify tasks." };
    }
    console.error("toggleTaskActive failed:", error);
    return { success: false as const, error: "Unable to update task status." };
  }
}

export async function toggleTaskDefault(taskId: string) {
  try {
    const user = await requireActionAccess("finance");
    await toggleTaskDefaultService(taskId, user.id);
    revalidatePath("/dashboard/finance/tasks");
    revalidatePath("/dashboard", "layout");
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof Error && ["Unauthorized", "Forbidden"].includes(error.message)) {
      return { success: false as const, error: "You need Finance or Admin access to modify tasks." };
    }
    console.error("toggleTaskDefault failed:", error);
    return { success: false as const, error: "Unable to update default status." };
  }
}

export async function deleteTaskOrDeactivate(taskId: string) {
  try {
    const user = await requireActionAccess("finance");
    const result = await deleteTaskOrDeactivateService(taskId, user.id);
    revalidatePath("/dashboard/finance/tasks");
    revalidatePath("/dashboard", "layout");
    return {
      success: true as const,
      action: result.action,
      message:
        result.action === "DEACTIVATED"
          ? "Task is linked to existing projects, so it was deactivated to preserve historical timesheets."
          : "Task was permanently deleted from the catalog.",
    };
  } catch (error: unknown) {
    if (error instanceof Error && ["Unauthorized", "Forbidden"].includes(error.message)) {
      return { success: false as const, error: "You need Finance or Admin access to remove tasks." };
    }
    console.error("deleteTaskOrDeactivate failed:", error);
    return { success: false as const, error: "Unable to remove this task. Please try again." };
  }
}
