import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DMResourceRequestsClient from "@/components/DMResourceRequestsClient";

interface ResourceRequestsPageProps {
  searchParams: Promise<{
    projectId?: string;
  }>;
}

export default async function DMResourceRequestsPage({ searchParams }: ResourceRequestsPageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { projectId } = await searchParams;

  // 1. Fetch DM's projects
  const projects = await prisma.project.findMany({
    where: {
      deliveryManagerId: user.id,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  const projectIds = projects.map(p => p.id);

  // 2. Fetch designations for dropdown
  const designations = await prisma.designation.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  // 3. Fetch DM's active requests
  const initialRequests = await prisma.resourceRequest.findMany({
    where: {
      projectId: { in: projectIds },
      isActive: true,
    },
    include: {
      project: {
        select: { name: true },
      },
      designation: {
        select: { name: true },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Delivery Management · Staffing
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Resource Requests
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Request additional resources from the Talent Management Group (TMG) for your assigned
          projects.
        </p>
      </header>

      <DMResourceRequestsClient
        initialRequests={initialRequests}
        projects={projects}
        designations={designations}
        preselectedProjectId={projectId}
      />
    </div>
  );
}
