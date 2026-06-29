import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AllocationStatus } from "@/generated/prisma";
import { cn } from "@/lib/utils";
import { TrendingUp, Users, AlertTriangle, ShieldCheck, Gauge } from "lucide-react";

function capacityColor(value: number) {
  if (value >= 80) return "bg-success";
  if (value >= 50) return "bg-primary";
  return "bg-warning";
}

export default async function DMUtilizationPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // 1. Fetch DM's projects
  const projects = await prisma.project.findMany({
    where: {
      deliveryManagerId: user.id,
      isActive: true,
    },
    include: {
      allocations: {
        where: {
          isActive: true,
          allocationStatus: AllocationStatus.PROJECT,
        },
        include: {
          employee: {
            include: {
              designation: true,
            },
          },
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });

  // Calculate stats for each project
  const projectStats = projects.map(proj => {
    const totalAllocPercent = proj.allocations.reduce((sum, a) => sum + Number(a.allocationPercentage || 0), 0);
    const avgUtilization = proj.allocations.length > 0 ? Math.round(totalAllocPercent / proj.allocations.length) : 0;
    
    // Bench risks (employees allocated < 50% on this project)
    const riskMembers = proj.allocations.filter(a => Number(a.allocationPercentage) < 50);

    return {
      id: proj.id,
      name: proj.name,
      teamSize: proj.allocations.length,
      averageUtilization: avgUtilization,
      totalHoursEquivalent: Math.round(totalAllocPercent * 0.4), // 100% allocation ~ 40 hours/week
      riskCount: riskMembers.length,
      allocations: proj.allocations.map(a => ({
        id: a.id,
        employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
        role: a.employee.designation?.name || "Resource",
        percentage: Number(a.allocationPercentage),
      })),
    };
  });

  return (
    <div className="space-y-6">
      <header className="min-w-0">
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Delivery Management · Capacity
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Project Utilization
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Monitor your projects&apos; capacity metrics, individual team member allocations, and
          bench transition risks.
        </p>
      </header>

      {projectStats.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Gauge className="size-6 text-muted-foreground" />
          </div>
          <h3 className="font-display text-base font-semibold text-foreground">No active projects</h3>
          <p className="text-sm text-muted-foreground">
            Utilization metrics will appear once projects have allocations.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {projectStats.map((proj) => (
            <div key={proj.id} className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm">
              {/* Project title and overall metric */}
              <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">{proj.name}</h3>
                  <span className="font-clock text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {proj.teamSize} allocated members · ~{proj.totalHoursEquivalent} hrs/week
                  </span>
                </div>
                <div className="flex w-max items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-2">
                  <TrendingUp className="size-4 text-primary" />
                  <span className="text-xs font-medium text-muted-foreground">Avg Utilization</span>
                  <span className="font-display text-sm font-semibold tabular-nums text-foreground">
                    {proj.averageUtilization}%
                  </span>
                </div>
              </div>

              {/* Capacity vs staff list */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* Capacity summary */}
                <div className="flex flex-col justify-center space-y-4 rounded-lg border border-border bg-muted/20 p-5">
                  <h4 className="font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Project Capacity Status
                  </h4>
                  <div className="space-y-2.5">
                    <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all", capacityColor(proj.averageUtilization))}
                        style={{ width: `${proj.averageUtilization}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-clock text-[0.56rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      <span>0%</span>
                      <span>Target 80%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  {proj.riskCount > 0 ? (
                    <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>
                        {proj.riskCount} team member{proj.riskCount > 1 ? "s are" : " is"} allocated
                        below 50% capacity — a potential bench risk.
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                      <span>All team members are fully utilized on this project.</span>
                    </div>
                  )}
                </div>

                {/* Member allocations */}
                <div className="space-y-3 lg:col-span-2">
                  <h4 className="font-clock text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Member Allocations
                  </h4>
                  {proj.allocations.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-xs text-muted-foreground">
                      No resources allocated.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {proj.allocations.map((a) => {
                        const low = a.percentage < 50;
                        return (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/20 p-3"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                                <Users className="size-4 text-muted-foreground" />
                              </span>
                              <div className="min-w-0">
                                <span className="block text-xs font-semibold text-foreground">
                                  {a.employeeName}
                                </span>
                                <span className="block text-[0.7rem] text-muted-foreground">{a.role}</span>
                              </div>
                            </div>
                            <span
                              className={cn(
                                "rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums",
                                low
                                  ? "border-warning/30 bg-warning/10 text-warning"
                                  : "border-primary/30 bg-primary/10 text-primary"
                              )}
                            >
                              {a.percentage}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
