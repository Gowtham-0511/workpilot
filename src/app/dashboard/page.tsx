import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";

export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/session-expired");
  }

  const userRoles = user.userRoles || [];
  
  if (userRoles.length === 0) {
    redirect("/dashboard/no-role");
  }

  // Define a priority order for roles (lower index = higher priority)
  const rolePriority = [
    "admin",
    "finance",
    "tmg",
    "approver",
    "delivery-manager",
    "delivery_manager",
    "employee"
  ];

  // Sort user roles based on priority list
  const sortedRoles = [...userRoles].sort((a, b) => {
    const aName = a.role.name.toLowerCase();
    const bName = b.role.name.toLowerCase();
    
    let aIndex = rolePriority.indexOf(aName);
    let bIndex = rolePriority.indexOf(bName);

    // If role not in list, put it at the end
    if (aIndex === -1) aIndex = 999;
    if (bIndex === -1) bIndex = 999;

    return aIndex - bIndex;
  });

  let primaryRole = sortedRoles[0].role.name.toLowerCase().replace(/\s+/g, '-');
  if (primaryRole === "tmg" || primaryRole === "delivery-manager" || primaryRole === "delivery_manager" || primaryRole === "approver") {
    primaryRole = "approval-workspace";
  }

  redirect(`/dashboard/${primaryRole}`);
}
