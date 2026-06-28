import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getBenchEmployees } from "@/actions/tmg";
import { prisma } from "@/lib/prisma";
import BenchManagementClient from "@/components/BenchManagementClient";
import { Armchair } from "lucide-react";

export default async function TMGBenchPage() {
  const user = await getCurrentUser();
  const benchEmployeesRes = await getBenchEmployees();
  
  // Fetch active projects and managers for potential assignments
  const [projects, managers] = await Promise.all([
    prisma.project.findMany({
      where: {
        isActive: true,
        status: "ACTIVE",
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: {
              name: {
                in: ["TMG", "Delivery Manager", "Admin"],
              },
            },
          },
        },
      },
      orderBy: {
        firstName: "asc",
      },
    }),
  ]);

  const benchEmployees = benchEmployeesRes.success && benchEmployeesRes.data ? benchEmployeesRes.data : [];

  const isTMG = user?.userRoles?.some((ur) => ur.role.name.toLowerCase() === "tmg") || false;
  const isReadOnly = !isTMG;

  return (
    <div className="space-y-6">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Talent Management
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <Armchair className="size-5" />
          </span>
          Bench Management
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Track skills and bench duration, assign idle resources to active
          projects, and configure training tracks.
        </p>
      </header>

      <BenchManagementClient
        initialEmployees={benchEmployees}
        projects={projects}
        managers={managers}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
