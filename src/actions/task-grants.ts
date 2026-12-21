"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import { loadMemberTaskGrants, saveMemberTaskGrants } from "../lib/tasks/grantService";
import type { MemberTaskGrants } from "../lib/tasks/grantRepository";

type Result<T> = { success: true; data: T } | { success: false; error: string };

function failure(error: unknown): { success: false; error: string } {
  if (error instanceof ZodError) return { success: false, error: "The request was not valid. Refresh and try again." };
  return { success: false, error: error instanceof Error ? error.message : "Something went wrong. Try again." };
}

/** Project tasks, catalog and current extra-task grants for one project allocation. Finance only. */
export async function getMemberTaskGrants(input: unknown): Promise<Result<MemberTaskGrants>> {
  try {
    await requireActionAccess("finance");
    return { success: true, data: await loadMemberTaskGrants(input) };
  } catch (error) {
    return failure(error);
  }
}

/** Replaces the extra tasks granted to one employee on one project allocation. Finance only; audited. */
export async function setMemberTaskGrants(input: unknown): Promise<Result<{ grantedTaskIds: string[]; alreadyOnProject: string[] }>> {
  try {
    const actor = await requireActionAccess("finance");
    const data = await saveMemberTaskGrants(input, actor.id);
    revalidatePath("/dashboard/finance/allocations");
    revalidatePath("/dashboard/employee");
    return { success: true, data };
  } catch (error) {
    return failure(error);
  }
}
