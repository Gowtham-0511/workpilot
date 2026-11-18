import { prisma } from "../../../../lib/prisma";
import UserManagementClient from "../../../../components/UserManagementClient";

export default async function AdminUsersPage() {
  // Fetch database entries for loading the client management dashboard
  const [users, countries, departments, designations, roles] = await Promise.all([
    prisma.user.findMany({
      include: {
        country: true,
        department: true,
        designation: true,
        userRoles: {
          include: {
            role: true,
          },
        },
        employeeReporting: {
          where: {
            isActive: true,
            reportingType: "ORGANIZATION",
          },
        },
      },
      orderBy: {
        employeeCode: "asc",
      },
    }),
    prisma.country.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.department.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.designation.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        level: "asc",
      },
    }),
    prisma.role.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  // Directory readouts — the instrument-panel signature of this masthead.
  const activeCount = users.filter((u) => u.status === "ACTIVE").length;
  const onLeaveCount = users.filter((u) => u.status === "ON_LEAVE").length;
  const countryCount = new Set(
    users.map((u) => u.countryId).filter(Boolean)
  ).size;

  const readouts = [
    { label: "Headcount", value: users.length },
    { label: "Active", value: activeCount, accent: "text-success" },
    { label: "On Leave", value: onLeaveCount, accent: "text-warning" },
    { label: "Countries", value: countryCount },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
            People &amp; Access · Directory
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            User Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Provision, search, and manage employee directories, access scopes,
            and reporting lines.
          </p>
        </div>

        {/* Instrument readout strip */}
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 lg:shrink-0">
          {readouts.map((r) => (
            <div
              key={r.label}
              className="flex flex-col gap-1 bg-card px-3 py-3 sm:px-4"
            >
              <dt className="font-clock text-[0.56rem] uppercase tracking-[0.14em] text-muted-foreground">
                {r.label}
              </dt>
              <dd
                className={`font-display text-xl font-semibold tabular-nums sm:text-2xl ${
                  r.accent ?? "text-foreground"
                }`}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <UserManagementClient
        initialUsers={users}
        countries={countries}
        departments={departments}
        designations={designations}
        roles={roles}
      />
    </div>
  );
}
