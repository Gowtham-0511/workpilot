"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import {
  UserCircle,
  Mail,
  Phone,
  Building2,
  MapPin,
  Calendar,
  Briefcase,
  Shield,
  Award,
  Star,
  Clock3,
  IdCard,
} from "lucide-react";

interface ProfileData {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone: string | null;
  employmentType: string;
  status: string;
  joiningDate: string;
  department: string;
  designation: string;
  country: string;
  roles: string[];
  skills: string | null;
  reportingManager: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface EmployeeProfileClientProps {
  profile: ProfileData;
}

function statusStyle(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-success/12 text-success";
    case "ON_LEAVE":
      return "bg-warning/15 text-warning";
    case "INACTIVE":
      return "bg-muted text-muted-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function tenureFrom(joiningDate: string, now: number): string {
  const join = new Date(joiningDate);
  let months =
    (new Date(now).getFullYear() - join.getFullYear()) * 12 +
    (new Date(now).getMonth() - join.getMonth());
  if (months < 0) months = 0;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years === 0) return `${rem} mo`;
  if (rem === 0) return `${years} yr`;
  return `${years}y ${rem}m`;
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="font-clock text-[0.54rem] font-medium uppercase tracking-[0.12em] text-muted-foreground/70">
          {label}
        </p>
        <div className="mt-0.5 text-sm font-medium text-foreground">{value}</div>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  delay,
  children,
}: {
  title: string;
  icon: React.ElementType;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="wp-rise rounded-3xl border border-border bg-card p-6"
      style={{ animationDelay: `${delay}ms` }}
    >
      <h3 className="mb-5 flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        <Icon className="size-4 text-primary" />
        {title}
      </h3>
      {children}
    </section>
  );
}

export default function EmployeeProfileClient({
  profile,
}: EmployeeProfileClientProps) {
  const [now] = useState(() => Date.now());

  const skillTags = profile.skills
    ? profile.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const joined = new Date(profile.joiningDate).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section
        className="wp-rise relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
        style={{ animationDelay: "100ms" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(55% 90% at 100% 0%, color-mix(in oklch, var(--primary), transparent 88%), transparent 60%)",
          }}
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-5">
            <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-[oklch(0.62_0.16_280)] font-display text-2xl font-bold text-white shadow-lg shadow-primary/30 ring-1 ring-inset ring-white/20">
              {profile.firstName.charAt(0)}
              {profile.lastName.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                  {profile.displayName}
                </h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-clock text-[0.56rem] font-bold uppercase tracking-[0.12em]",
                    statusStyle(profile.status)
                  )}
                >
                  <span className="size-1.5 rounded-full bg-current opacity-70" />
                  {profile.status.replace("_", " ")}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {profile.designation}
                <span className="px-1.5 text-muted-foreground/40">·</span>
                {profile.department}
              </p>
              <p className="mt-1 flex items-center gap-1.5 font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                <IdCard className="size-3" />
                {profile.employeeCode}
              </p>
            </div>
          </div>

          {/* Quick facts */}
          <div className="grid flex-1 grid-cols-3 gap-3 sm:max-w-md sm:justify-self-end">
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Tenure
              </p>
              <p className="mt-1.5 font-clock text-lg font-semibold tabular-nums text-foreground">
                {tenureFrom(profile.joiningDate, now)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Country
              </p>
              <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                {profile.country}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="font-clock text-[0.52rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Type
              </p>
              <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                {profile.employmentType.replace("_", " ")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Detail grid */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SectionCard title="Personal Information" icon={UserCircle} delay={160}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <InfoRow
              icon={Mail}
              label="Email"
              value={
                <span className="break-all">{profile.email}</span>
              }
            />
            <InfoRow icon={Phone} label="Phone" value={profile.phone || "—"} />
            <InfoRow
              icon={Briefcase}
              label="Employment Type"
              value={profile.employmentType.replace("_", " ")}
            />
            <InfoRow
              icon={Calendar}
              label="Joining Date"
              value={joined}
            />
          </div>
        </SectionCard>

        <SectionCard title="Organization" icon={Building2} delay={220}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <InfoRow
              icon={Building2}
              label="Department"
              value={profile.department}
            />
            <InfoRow
              icon={Award}
              label="Designation"
              value={profile.designation}
            />
            <InfoRow icon={MapPin} label="Country" value={profile.country} />
            <InfoRow
              icon={Shield}
              label="Roles"
              value={
                <div className="flex flex-wrap gap-1.5">
                  {profile.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full bg-primary/10 px-2 py-0.5 font-clock text-[0.56rem] font-semibold uppercase tracking-[0.08em] text-primary"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              }
            />
          </div>
        </SectionCard>

        {profile.reportingManager && (
          <SectionCard title="Reporting Manager" icon={UserCircle} delay={280}>
            <div className="flex items-center gap-4">
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                <UserCircle className="size-7" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {profile.reportingManager.name}
                </p>
                <p className="truncate break-all text-xs text-muted-foreground">
                  {profile.reportingManager.email}
                </p>
              </div>
            </div>
          </SectionCard>
        )}

        <SectionCard title="Skills & Certifications" icon={Star} delay={340}>
          {skillTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {skillTags.map((skill, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  <Star className="size-3 text-primary" />
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <Clock3 className="size-4" />
              No skills added yet.
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
