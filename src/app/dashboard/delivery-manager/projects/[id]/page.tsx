import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDMProjectDetails, getDMProjectTeam, getPendingApprovals } from "@/actions/dm";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import AddProjectActivityButton from "@/components/AddProjectActivityButton";
import {
  Building2,
  Calendar,
  Layers,
  Users,
  Clock,
  TrendingUp,
  UserPlus,
  FileText,
  UserMinus,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";

interface ProjectDetailsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

function statusStyles(status: string) {
  switch (status) {
    case "ACTIVE":
      return { badge: "border-success/30 bg-success/10 text-success", dot: "bg-success" };
    case "PLANNING":
      return { badge: "border-primary/30 bg-primary/10 text-primary", dot: "bg-primary" };
    default:
      return { badge: "border-border bg-muted text-muted-foreground", dot: "bg-muted-foreground/50" };
  }
}

const dateFmt: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };

export default async function DMProjectDetailsPage({ params, searchParams }: ProjectDetailsPageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { id } = await params;
  const { tab } = await searchParams;
  const activeTab = tab || "overview";

  const projectDetailsRes = await getDMProjectDetails(id, user.id);
  if (!projectDetailsRes.success || !projectDetailsRes.data) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-8 text-center shadow-sm">
        <div className="flex size-12 items-center justify-center rounded-full bg-destructive/15">
          <AlertTriangle className="size-6 text-destructive" />
        </div>
        <h2 className="font-display text-lg font-semibold text-foreground">
          Access Denied or Project Not Found
        </h2>
        <p className="text-sm text-muted-foreground">
          You are either not authorized to view this project, or the project does not exist.
        </p>
        <Link
          href="/dashboard/delivery-manager/projects"
          className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" />
          Back to Projects
        </Link>
      </div>
    );
  }

  const project = projectDetailsRes.data;
  const s = statusStyles(project.status);

  const teamRes = await getDMProjectTeam(id);
  const team = teamRes.success && teamRes.data ? teamRes.data : [];

  const approvalsRes = await getPendingApprovals(user.id, id);
  const pendingTimesheets = approvalsRes.success && approvalsRes.data ? approvalsRes.data : [];

  const resourceRequests = await prisma.resourceRequest.findMany({
    where: { projectId: id, isActive: true },
    include: { designation: true, requestedBy: true },
    orderBy: { createdAt: "desc" },
  });

  const tabs = [
    { id: "overview", name: "Overview", icon: Layers, count: 0 },
    { id: "team", name: "Team", icon: Users, count: team.length },
    { id: "timesheets", name: "Timesheets", icon: Clock, count: pendingTimesheets.length },
    { id: "reports", name: "Reports", icon: FileText, count: 0 },
    { id: "utilization", name: "Utilization", icon: TrendingUp, count: 0 },
    { id: "requests", name: "Resource Requests", icon: UserPlus, count: resourceRequests.length },
  ];

  return (
    <div className="space-y-6">
      {/* Back link & header */}
      <div className="space-y-4">
        <Link
          href="/dashboard/delivery-manager/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to My Projects
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
              Project · {project.client.clientCode}
            </p>
            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {project.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Building2 className="size-4" />
              {project.client.name}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium uppercase tracking-wide",
              s.badge
            )}
          >
            <span className={cn("size-1.5 rounded-full", s.dot)} />
            {project.status}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="wp-scroll flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <Link
              key={t.id}
              href={`/dashboard/delivery-manager/projects/${id}?tab=${t.id}`}
              className={cn(
                "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                isActive
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("size-4", isActive ? "text-primary" : "")} />
              {t.name}
              {t.count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[0.62rem] font-semibold tabular-nums",
                    isActive ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                  )}
                >
                  {t.count}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Tab contents */}
      <div>
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
              <section>
                <h3 className="font-display text-base font-semibold text-foreground">
                  Project Description
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {project.description || "No project description provided."}
                </p>
              </section>

              <div className="h-px bg-border" />

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    Activities / WBS Scope
                  </h3>
                  <AddProjectActivityButton projectId={project.id} />
                </div>
                {project.projectActivities.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                    No scope activities assigned to this project.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {project.projectActivities.map((act) => (
                      <div
                        key={act.id}
                        className="rounded-lg border border-border bg-muted/20 p-4"
                      >
                        <h4 className="text-sm font-semibold text-foreground">{act.name}</h4>
                        <span className="mt-1 block font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                          {act.billingType}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h3 className="font-display text-base font-semibold text-foreground">
                Project Metadata
              </h3>
              <dl className="mt-4 space-y-3.5 text-sm">
                {[
                  { label: "Delivery Manager", value: project.deliveryManager.displayName },
                  {
                    label: "Duration",
                    value: `${new Date(project.startDate).toLocaleDateString(undefined, dateFmt)} → ${
                      project.endDate
                        ? new Date(project.endDate).toLocaleDateString(undefined, dateFmt)
                        : "Ongoing"
                    }`,
                    icon: Calendar,
                  },
                  { label: "Billing Model", value: project.billingModel.replace(/_/g, " ") },
                  { label: "Client Code", value: project.client.clientCode },
                ].map((row, i, arr) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className={cn(
                        "flex items-center justify-between gap-3",
                        i < arr.length - 1 && "border-b border-border pb-3.5"
                      )}
                    >
                      <dt className="text-muted-foreground">{row.label}</dt>
                      <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                        {Icon && <Icon className="size-4 text-muted-foreground" />}
                        {row.value}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        )}

        {activeTab === "team" && (
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-foreground">
                Project Staff Allocations
              </h3>
              <Link
                href={`/dashboard/delivery-manager/resource-requests?projectId=${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <UserPlus className="size-4" />
                Request Resource
              </Link>
            </div>

            {team.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-10 text-center">
                <Users className="size-7 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No team members allocated to this project.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {team.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/20 p-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {member.name}
                      </span>
                      <span className="block text-xs font-medium text-primary">
                        {member.designation}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {member.department}
                      </span>
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-card px-2 py-0.5 text-[0.62rem] font-medium text-muted-foreground">
                        Allocation:
                        <span className="font-semibold tabular-nums text-foreground">
                          {member.allocationPercentage}%
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/delivery-manager/release?employeeId=${member.employeeId}&projectId=${id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-[0.7rem] font-medium text-destructive transition-colors hover:bg-destructive/15"
                    >
                      <UserMinus className="size-3.5" />
                      Release
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "timesheets" && (
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h3 className="mb-5 font-display text-lg font-semibold text-foreground">
              Pending Project Timesheets
            </h3>

            {pendingTimesheets.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-10 text-center">
                <Clock className="size-7 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No pending timesheets for this project.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTimesheets.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-muted/20 p-5 md:flex-row md:items-center"
                  >
                    <div>
                      <span className="block text-sm font-semibold text-foreground">
                        {t.employeeName}
                      </span>
                      <span className="block text-xs text-muted-foreground">{t.designation}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Week ending: {new Date(t.weekEnd).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="block font-display text-lg font-semibold tabular-nums text-foreground">
                          {t.totalHours} hrs
                        </span>
                        <span className="block font-clock text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                          Submitted
                        </span>
                      </div>
                      <Link
                        href="/dashboard/delivery-manager/approvals"
                        className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "requests" && (
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-foreground">
                TMG Resource Requests
              </h3>
              <Link
                href={`/dashboard/delivery-manager/resource-requests?projectId=${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <UserPlus className="size-4" />
                Staff Request
              </Link>
            </div>

            {resourceRequests.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-10 text-center">
                <UserPlus className="size-7 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No staffing requests made for this project.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {resourceRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-muted/20 p-5 md:flex-row md:items-center"
                  >
                    <div>
                      <span className="block text-sm font-semibold text-foreground">
                        {req.designation.name} ({req.quantity} position)
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Experience: {req.experienceYears}+ years
                      </span>
                      <div className="mt-2 flex items-center gap-3">
                        <span
                          className={cn(
                            "inline-flex rounded border px-1.5 py-0.5 text-[0.62rem] font-semibold",
                            req.priority === "HIGH"
                              ? "border-destructive/30 bg-destructive/10 text-destructive"
                              : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {req.priority}
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          Requested: {new Date(req.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide",
                        req.status === "APPROVED"
                          ? "border-success/30 bg-success/10 text-success"
                          : req.status === "PENDING"
                          ? "border-warning/30 bg-warning/10 text-warning"
                          : "border-destructive/30 bg-destructive/10 text-destructive"
                      )}
                    >
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "utilization" && (
          <div className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
            <h3 className="font-display text-lg font-semibold text-foreground">
              Resource Allocation & Capacity Analysis
            </h3>

            {team.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-10 text-center">
                <TrendingUp className="size-7 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No allocations to show.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {team.map((t) => {
                  const over = t.allocationPercentage > 100;
                  return (
                    <div key={t.id} className="space-y-2">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="text-foreground">
                          {t.name}{" "}
                          <span className="text-muted-foreground">({t.designation})</span>
                        </span>
                        <span className={over ? "text-warning" : "text-primary"}>
                          {t.allocationPercentage}% Allocated
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            over ? "bg-warning" : "bg-primary"
                          )}
                          style={{ width: `${Math.min(t.allocationPercentage, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "reports" && (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-12 text-center shadow-sm">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <FileText className="size-6 text-muted-foreground" />
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground">
              Project Level Reporting
            </h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Access the main Delivery Manager reporting center to export detailed weekly logs and
              utilization audits for billing.
            </p>
            <Link
              href="/dashboard/delivery-manager/reports"
              className="inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Go to Reports
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
