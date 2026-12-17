export type ActionCapability = "admin" | "finance" | "approvals" | "executive" | "employee";

export interface ActionPrincipal {
  id: string;
  isActive: boolean;
  status: string;
  designation: { level: number; name: string; isActive: boolean } | null;
  userRoles: readonly {
    isActive: boolean;
    role: { name: string; isActive: boolean };
  }[];
}

const financeRoles = ["finance", "finance specialist"];
const approvalRoles = ["approver", "delivery manager", "tmg"];
const leadershipTitle = /practice|president|director|chief|\b(?:ceo|coo|cto|cfo|cio|vp)\b/i;
const normalize = (name: string) => name.trim().toLowerCase().replace(/[_-]+/g, " ");

export function authorizeActionPrincipal<T extends ActionPrincipal>(user: T | null, capability: ActionCapability): T {
  if (!user) throw new Error("Unauthorized");
  if (!canAccessAction(user, capability)) throw new Error("Forbidden");
  return user;
}

/** Levels run from 1 (most senior); 0 means the level was never set, so only the title counts. */
function isLeadershipDesignation({ level, name }: { level: number; name: string }): boolean {
  return (level >= 1 && level <= 3) || leadershipTitle.test(name);
}

/** Built-in capabilities mirror the application's existing workspace access. */
export function canAccessAction(user: ActionPrincipal, capability: ActionCapability): boolean {
  if (!user.isActive || ["INACTIVE", "TERMINATED"].includes(user.status)) return false;
  const roles = user.userRoles
    .filter((assignment) => assignment.isActive && assignment.role.isActive)
    .map((assignment) => normalize(assignment.role.name));
  if (capability === "employee") return roles.length > 0;
  if (roles.includes("admin")) return true;
  if (capability === "admin") return false;
  if (capability === "finance") return roles.some((role) => financeRoles.includes(role));
  if (capability === "approvals") return roles.some((role) => approvalRoles.includes(role));
  const designation = user.designation;
  return roles.some((role) => [...financeRoles, "delivery manager"].includes(role)) ||
    (roles.length > 0 && !!designation?.isActive && isLeadershipDesignation(designation));
}
