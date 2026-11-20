"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionAccess } from "../lib/auth/actionAuthorization";
import { saveBillingModel } from "../lib/billing-models/service";
import { BillingModelRuleError } from "../lib/billing-models/rules";

export async function upsertBillingModel(input: unknown) {
  try {
    const user = await requireActionAccess("finance");
    await saveBillingModel(input, user.id);
    revalidatePath("/dashboard/finance/lookups");
    revalidatePath("/dashboard/finance/projects");
    revalidatePath("/dashboard/finance/clients");
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false as const, error: error.issues[0]?.message ?? "Check the billing model details." };
    }
    if (error instanceof BillingModelRuleError) {
      return { success: false as const, error: error.message };
    }
    if (error instanceof Error && ["Unauthorized", "Forbidden"].includes(error.message)) {
      return { success: false as const, error: "You need Finance or Admin access to manage billing models." };
    }
    console.error("upsertBillingModel failed:", error);
    return { success: false as const, error: "Unable to save this billing model. Please try again." };
  }
}
