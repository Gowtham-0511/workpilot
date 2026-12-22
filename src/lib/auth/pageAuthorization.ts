import { redirect } from "next/navigation";
import { getCurrentUser } from "../auth";
import { canAccessAction, type ActionCapability } from "./actionPolicy";

/**
 * Page version of requireActionAccess(): redirects instead of throwing. Layouts
 * do not run again when moving between their pages, so each page must handle an
 * ended session itself.
 */
export async function requirePageAccess(capability: ActionCapability) {
  const user = await getCurrentUser();
  if (!user) redirect("/session-expired");
  if (!canAccessAction(user, capability)) redirect("/dashboard");
  return user;
}
