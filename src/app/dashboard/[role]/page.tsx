import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
import { signOutAction } from "@/actions/auth-actions";

interface DashboardRolePageProps {
  params: Promise<{
    role: string;
  }>;
}

export default async function DashboardRolePage({ params }: DashboardRolePageProps) {
  const user = await getCurrentUser();
  const { role } = await params;

  if (!user) {
    redirect("/session-expired");
  }

  const userRoles = user.userRoles || [];
  const rolesList = userRoles.map((ur) => ur.role.name);

  // Normalize helper to compare role strings robustly (ignores casing, spaces, hyphens, underscores)
  const normalizeRole = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, "");

  const decodedRole = decodeURIComponent(role);
  const normalizedTargetRole = normalizeRole(decodedRole);
  
  // Find original role name from database for clean display (e.g. "Delivery Manager" instead of "delivery-manager")
  let currentRoleName = userRoles.find(
    (ur) => normalizeRole(ur.role.name) === normalizedTargetRole
  )?.role.name || decodedRole;

  if (currentRoleName.toLowerCase() === "delivery manager" || currentRoleName.toLowerCase() === "delivery_manager" || currentRoleName.toLowerCase() === "tmg" || currentRoleName.toLowerCase() === "approver") {
    currentRoleName = "Approver";
  }

  // Check if user has this role
  const hasAccess =
    rolesList.some((rName) => normalizeRole(rName) === normalizedTargetRole) ||
    (role === "no-role" && rolesList.length === 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Background Accent Lines */}
      <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-b from-blue-950/20 to-transparent pointer-events-none" />

      {/* Header / Navbar */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-violet-600">
                <span className="font-bold text-white text-sm">W</span>
              </div>
              <span className="font-semibold text-lg tracking-tight text-white">Workpilot</span>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-sm font-medium text-slate-200">{user.displayName}</span>
                <span className="text-xs text-slate-400">{currentRoleName} View</span>
              </div>
              <form action={signOutAction}>
                <button type="submit" className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white active:scale-95">
                  Sign Out
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace Content */}
      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {!hasAccess ? (
          <div className="rounded-2xl border border-rose-950 bg-rose-950/10 p-6 text-center backdrop-blur-md">
            <h2 className="text-xl font-semibold text-rose-400">Access Restricted</h2>
            <p className="mt-2 text-sm text-slate-400">
              You are trying to access the <span className="font-bold capitalize">{role}</span> dashboard, 
              but your profile is only authorized for: <span className="font-bold capitalize">{rolesList.join(", ") || "no role"}</span>.
            </p>
            <div className="mt-4">
              <Link href="/dashboard" className="text-sm text-blue-400 underline hover:text-blue-300">
                Go to default Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* User Overview Section */}
            <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-6 backdrop-blur-md md:p-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-white sm:text-3xl">
                    Hello, {user.firstName}!
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Welcome back. Here is your workstation summary for today.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {userRoles.map((ur) => {
                    let rSlug = ur.role.name.toLowerCase().replace(/\s+/g, '-');
                    if (rSlug === "delivery-manager" || rSlug === "delivery_manager" || rSlug === "tmg" || rSlug === "approver") {
                      rSlug = "approval-workspace";
                    }
                    const isActive = normalizeRole(ur.role.name) === normalizedTargetRole;
                    return (
                      <Link href={`/dashboard/${rSlug}`} key={ur.id} title={`Switch to ${ur.role.name} dashboard`}>
                        <span
                          className={`rounded-full px-3.5 py-1 text-xs font-semibold tracking-wide uppercase transition-all duration-200 cursor-pointer ${
                            isActive
                              ? "bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-sm shadow-blue-500/5"
                              : "bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800 hover:text-slate-100 hover:border-slate-700 active:scale-95"
                          }`}
                        >
                          {ur.role.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Grid of Profile Stats */}
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-5">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block">Employee ID</span>
                  <span className="mt-2 text-lg font-semibold text-slate-200 block">{user.employeeCode}</span>
                </div>
                <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-5">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block">Department</span>
                  <span className="mt-2 text-lg font-semibold text-slate-200 block">{user.department?.name || "N/A"}</span>
                </div>
                <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-5">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block">Designation</span>
                  <span className="mt-2 text-lg font-semibold text-slate-200 block">{user.designation?.name || "N/A"}</span>
                </div>
                <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-5">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block">Employment Type</span>
                  <span className="mt-2 text-lg font-semibold text-slate-200 block capitalize">{user.employmentType.replace("_", " ")}</span>
                </div>
              </div>
            </div>

            {/* Role Specific Mock Views */}
            {role === "no-role" && (
              <div className="rounded-2xl border border-yellow-950/80 bg-yellow-950/10 p-6 text-center backdrop-blur-md">
                <h2 className="text-xl font-semibold text-yellow-500">No Role Assigned</h2>
                <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
                  Your Microsoft account is verified, but you have not been assigned any roles in Workpilot yet. 
                  Please contact your administrator to provision your access permissions.
                </p>
              </div>
            )}

            {role !== "no-role" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-6 lg:col-span-2">
                  <h3 className="text-lg font-semibold text-white">Role Activities & Access</h3>
                  <p className="mt-1 text-sm text-slate-400">
                    You are currently viewing the platform with <strong className="capitalize text-slate-200">{currentRoleName}</strong> privileges.
                  </p>
                  <div className="mt-6 space-y-4">
                    <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-4 flex justify-between items-center">
                      <div>
                        <h4 className="text-sm font-medium text-slate-200">Timesheets Summary</h4>
                        <p className="text-xs text-slate-500">Track and review submitted hours</p>
                      </div>
                      <span className="text-xs bg-slate-900 px-3 py-1 rounded-full text-slate-400 border border-slate-800">Enabled</span>
                    </div>
                    <div className="rounded-xl border border-slate-900 bg-slate-900/40 p-4 flex justify-between items-center">
                      <div>
                        <h4 className="text-sm font-medium text-slate-200">Project Allocations</h4>
                        <p className="text-xs text-slate-500">View active projects and resource allocations</p>
                      </div>
                      <span className="text-xs bg-slate-900 px-3 py-1 rounded-full text-slate-400 border border-slate-800">Enabled</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-6">
                  <h3 className="text-lg font-semibold text-white">System Information</h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between border-b border-slate-900 pb-2">
                      <span className="text-slate-500">Status</span>
                      <span className="text-emerald-400 font-medium capitalize">{user.status.toLowerCase()}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-900 pb-2">
                      <span className="text-slate-500">Email</span>
                      <span className="text-slate-300">{user.email}</span>
                    </div>
                    <div className="flex justify-between pb-2">
                      <span className="text-slate-500">Member Since</span>
                      <span className="text-slate-300">{new Date(user.joiningDate).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
