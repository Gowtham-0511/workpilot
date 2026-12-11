import { signOut } from "@/auth";
import { withBasePath } from "@/lib/basePath";

/**
 * Pages send users here when their Auth.js session is still valid but no
 * active Workpilot user matches it (the user was deactivated, or the session
 * was issued against a different database). Redirecting straight to /login
 * would loop forever: the middleware sees a valid session on /login and sends
 * the user back to /dashboard. Clearing the session cookie breaks that cycle.
 */
export async function GET() {
  await signOut({ redirectTo: withBasePath("/login") });
}
