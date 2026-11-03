import { getCurrentUser } from "../auth";
import { authorizeActionPrincipal, type ActionCapability } from "./actionPolicy";

/** Always resolves the principal from the session; never trusts caller role claims. */
export async function requireActionAccess(capability: ActionCapability) {
  const user = await getCurrentUser();
  return authorizeActionPrincipal(user, capability);
}
