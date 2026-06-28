import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getResourceRequests } from "@/actions/tmg";
import { prisma } from "@/lib/prisma";
import ResourceRequestsClient from "@/components/ResourceRequestsClient";
import { ClipboardList } from "lucide-react";

export default async function TMGRequestsPage() {
  const user = await getCurrentUser();
  const requestsRes = await getResourceRequests();

  const [projects, designations, employees] = await Promise.all([
    prisma.project.findMany({
      where: {
        isActive: true,
        status: "ACTIVE",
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
    prisma.user.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        firstName: "asc",
      },
    }),
  ]);

  const requests = requestsRes.success && requestsRes.data ? requestsRes.data : [];

  const isTMG = user?.userRoles?.some((ur) => ur.role.name.toLowerCase() === "tmg") || false;
  const isDM = user?.userRoles?.some((ur) => ur.role.name.toLowerCase().includes("delivery")) || false;
  
  // Only TMG has full CRUD (approvals, assignment, etc.)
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
            <ClipboardList className="size-5" />
          </span>
          Resource Requests
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Review delivery manager requisitions, approve requests, and route them
          to allocation.
        </p>
      </header>

      <ResourceRequestsClient
        initialRequests={requests}
        projects={projects}
        designations={designations}
        currentUser={user}
        isReadOnly={isReadOnly}
        isDM={isDM}
      />
    </div>
  );
}
