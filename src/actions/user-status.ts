"use server";

import { revalidatePath } from "next/cache";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { changeEmployeeStatus } from "@/lib/users/service";
import type { EmployeeStatusChange } from "@/lib/users/rules";

export async function updateEmployeeStatus(input: EmployeeStatusChange) {
  try {
    await requireActionAccess("finance");
    const user = await changeEmployeeStatus(input);
    revalidatePath("/dashboard/finance/users");
    revalidatePath("/dashboard/admin/users");
    return { success: true as const, exitDate: user.exitDate?.toISOString() ?? null };
  } catch (error: unknown) {
    return { success: false as const, error: error instanceof Error ? error.message : "Unable to update employee status. Please try again." };
  }
}
