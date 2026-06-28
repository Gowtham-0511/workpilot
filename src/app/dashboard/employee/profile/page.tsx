import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getEmployeeProfile } from "@/actions/employee";
import EmployeeProfileClient from "@/components/EmployeeProfileClient";
import { UserCircle, AlertCircle } from "lucide-react";

export default async function EmployeeProfilePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const result = await getEmployeeProfile(user.id);

  return (
    <div className="space-y-7">
      <header className="wp-rise" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
          Your Account
        </p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <UserCircle className="size-5" />
          </span>
          My Profile
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Your identity, role, and reporting line across the organization.
        </p>
      </header>

      {!result.success || !result.data ? (
        <div className="wp-rise flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          <AlertCircle className="size-5 shrink-0" />
          We couldn&apos;t load your profile. Please try again.
        </div>
      ) : (
        <EmployeeProfileClient profile={result.data} />
      )}
    </div>
  );
}
