import Link from "next/link";
import { prisma } from "../../../lib/prisma";
import {
  Users,
  Globe,
  Building,
  Activity,
  Briefcase,
  GitBranch,
  ShieldCheck,
  Database,
  ListChecks,
  ArrowRight,
} from "lucide-react";

export default async function AdminOverviewPage() {
  // Query counts and information for dashboard overview cards
  const [
    userCount,
    departmentCount,
    designationCount,
    countryCount,
    activityCount,
    roleCount,
    workflowCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.department.count(),
    prisma.designation.count(),
    prisma.country.count(),
    prisma.activityType.count(),
    prisma.role.count(),
    prisma.approvalWorkflow.count(),
  ]);

  const cards = [
    {
      name: "Total Employees",
      value: userCount,
      description: "Registered platform users",
      icon: Users,
      href: "/dashboard/admin/users",
    },
    {
      name: "Active Countries",
      value: countryCount,
      description: "Operating regions & policies",
      icon: Globe,
      href: "/dashboard/admin/countries",
    },
    {
      name: "Departments",
      value: departmentCount,
      description: "Internal organization units",
      icon: Building,
      href: "/dashboard/admin/organization",
    },
    {
      name: "Designations",
      value: designationCount,
      description: "Hierarchical user grades",
      icon: Briefcase,
      href: "/dashboard/admin/organization",
    },
    {
      name: "Activity Types",
      value: activityCount,
      description: "Timesheet logging master",
      icon: Activity,
      href: "/dashboard/admin/lookups",
    },
    {
      name: "Workflows",
      value: workflowCount,
      description: "Timesheet approval routes",
      icon: GitBranch,
      href: "/dashboard/admin/workflows",
    },
  ];

  const checklist = [
    {
      done: userCount > 0,
      label:
        userCount > 0
          ? `Users configured (${userCount})`
          : "Configure initial employee profiles",
    },
    {
      done: countryCount > 0,
      label:
        countryCount > 0
          ? `Operating countries set (${countryCount})`
          : "Add operating country definitions",
    },
    {
      done: workflowCount > 0,
      label:
        workflowCount > 0
          ? `Approval workflows active (${workflowCount})`
          : "No approval workflows configured",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="font-clock text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
          Overview
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Admin Control Center
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Manage system configuration, country policies, user access, and
          approval pipelines from one place.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.name}
              href={card.href}
              className="group relative flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <span className="font-clock text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                  {card.name}
                </span>
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                  <Icon className="size-[1.1rem]" />
                </span>
              </div>

              <div className="mt-4 font-display text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                {card.value}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {card.description}
              </p>

              <div className="mt-4 flex items-center gap-1.5 font-clock text-[0.64rem] uppercase tracking-[0.14em] text-primary/80 transition-colors group-hover:text-primary">
                Manage
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Health + checklist */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Platform health */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <h3 className="font-clock text-[0.64rem] uppercase tracking-[0.18em] text-muted-foreground">
              Platform health
            </h3>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <div className="flex items-center gap-2 font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Access roles
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                  {roleCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  RBAC roles defined
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <div className="flex items-center gap-2 font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                <Database className="size-3.5" aria-hidden="true" />
                Database
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <span className="size-2 rounded-full bg-success shadow-[0_0_8px_1px] shadow-success/50" />
                <span className="text-sm font-medium text-foreground">
                  Connected
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick checklist */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <ListChecks className="size-4 text-primary" aria-hidden="true" />
            <h3 className="font-clock text-[0.64rem] uppercase tracking-[0.18em] text-muted-foreground">
              Setup checklist
            </h3>
          </div>

          <ul className="mt-4 space-y-3">
            {checklist.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-2.5 text-sm text-muted-foreground"
              >
                <span
                  className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                    item.done ? "bg-success" : "bg-warning"
                  }`}
                />
                <span className={item.done ? "text-foreground/80" : undefined}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
