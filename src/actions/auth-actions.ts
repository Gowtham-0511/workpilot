"use server";

import { signIn, signOut } from "@/auth";
import { withBasePath } from "@/lib/basePath";

// Auth.js resolves redirectTo against the site origin, not the Next.js
// basePath, so the "/chronos" prefix must be included here.
export async function signInAction() {
  await signIn("microsoft-entra-id", { redirectTo: withBasePath("/dashboard") });
}

export async function signOutAction() {
  await signOut({ redirectTo: withBasePath("/login") });
}
