"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X, ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { useNow } from "@/hooks/use-now";
import { NAV_CONFIG, type RoleKey } from "@/components/dashboard/nav-config";
import { signOutAction } from "@/actions/auth-actions";

interface DashboardShellProps {
  roleKey: RoleKey;
  userDisplayName: string;
  userRoles: {
    role: {
      name: string;
    };
  }[];
  children: React.ReactNode;
}

const pad = (n: number) => String(n).padStart(2, "0");

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function UserAvatar({ displayName }: { displayName: string }) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;

    const fetchProfilePhoto = async () => {
      try {
        const response = await fetch("/api/user/photo");
        if (response.status === 200) {
          const blob = await response.blob();
          objectUrl = URL.createObjectURL(blob);
          setAvatarUrl(objectUrl);
        }
      } catch (err) {
        console.debug("Could not fetch profile photo:", err);
      }
    };

    fetchProfilePhoto();

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  if (avatarUrl) {
    return (
      <span className="flex size-9 shrink-0 overflow-hidden rounded-full ring-1 ring-primary/25">
        <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
      </span>
    );
  }

  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/12 font-clock text-xs font-semibold text-primary ring-1 ring-primary/25">
      {getInitials(displayName)}
    </span>
  );
}

function BrandMark({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex items-center justify-center rounded-lg bg-white p-1.5 shadow-sm ring-1 ring-black/5">
        <Image
          src="/systechlogo.png"
          alt="Systech"
          width={251}
          height={231}
          priority
          className="h-6 w-auto"
        />
      </span>
      <div className="flex flex-col">
        <span className="font-display text-sm font-semibold leading-none tracking-tight text-foreground">
          Workpilot
        </span>
        <span className="mt-1 font-clock text-[0.6rem] font-medium uppercase tracking-[0.2em] text-primary">
          {subtitle}
        </span>
      </div>
    </div>
  );
}

/** Live instrument readout — weekday + time with a pulsing status dot. */
function ClockReadout() {
  const date = useNow();
  const ready = date !== null;
  const time = ready
    ? `${pad(date.getHours())}:${pad(date.getMinutes())}`
    : "--:--";
  const weekday = ready
    ? date.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase()
    : "";

  return (
    <div className="flex items-center gap-2 font-clock text-[0.72rem] tracking-[0.12em] text-muted-foreground">
      <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
      {weekday ? <span className="text-foreground/70">{weekday}</span> : null}
      <span className="tabular-nums text-foreground">{time}</span>
    </div>
  );
}

export default function DashboardShell({
  roleKey,
  userDisplayName,
  userRoles,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const config = NAV_CONFIG[roleKey];

  // Roles the user can switch to, excluding the one they are currently viewing and TMG.
  const otherRoles = userRoles.filter(
    (ur) => {
      const name = ur.role.name.toLowerCase();
      const isViewingWorkspace = roleKey === "approval-workspace" && (name === "delivery manager" || name === "delivery_manager" || name === "tmg" || name === "approver");
      return name !== "tmg" && !isViewingWorkspace && name.replace(/\s+/g, "-") !== roleKey;
    }
  );

  const isItemActive = (href: string) =>
    pathname === href ||
    (href !== config.homeHref && pathname.startsWith(href + "/"));

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground lg:flex-row">
      {/* azure instrument accent at the very top edge */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur lg:hidden">
        <BrandMark subtitle={config.subtitle} />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-background/70 backdrop-blur-sm lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar — the single source of all navigation chrome */}
      <aside
        className={cn(
          "fixed bottom-0 left-0 top-16 z-20 flex w-64 flex-col border-r border-border bg-card p-4 transition-transform duration-300 lg:top-0 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand (desktop) */}
        <div className="mb-3 hidden h-16 shrink-0 items-center border-b border-border px-2 pb-4 lg:flex">
          <BrandMark subtitle={config.subtitle} />
        </div>

        {/* Navigation */}
        <nav className="wp-scroll -mr-1 flex-1 overflow-y-auto py-2 pr-1">
          {config.navGroups.map((group, gi) => (
            <div
              key={group.label ?? `group-${gi}`}
              className={gi > 0 ? "mt-5" : ""}
            >
              {group.label && (
                <p className="mb-1.5 px-3 font-clock text-[0.6rem] font-medium uppercase tracking-[0.18em] text-muted-foreground/70">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isItemActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary" />
                      )}
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : "text-muted-foreground/80 group-hover:text-foreground"
                        )}
                      />
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: clock + theme, user, switch, sign out */}
        <div className="mt-auto shrink-0 border-t border-border pt-4">
          <div className="mb-3 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
            <ClockReadout />
            <ThemeToggle />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              aria-expanded={isDropdownOpen}
              aria-haspopup="menu"
              className={cn(
                "flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors",
                isDropdownOpen
                  ? "border-border bg-accent"
                  : "border-transparent hover:border-border hover:bg-muted/40"
              )}
            >
              <UserAvatar displayName={userDisplayName} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-foreground">
                  {userDisplayName}
                </span>
                <span className="font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                  {config.roleLabel}
                </span>
              </div>
              {isDropdownOpen ? (
                <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              )}
            </button>

            {isDropdownOpen && (
              <div
                role="menu"
                className="wp-scroll absolute bottom-full left-0 right-0 z-30 mb-1.5 max-h-72 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-xl animate-in fade-in slide-in-from-bottom-1"
              >
                <p className="px-2.5 pb-1 pt-1.5 font-clock text-[0.56rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                  Switch dashboard
                </p>
                <Link
                  href="/dashboard"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <span className="size-1.5 rounded-full bg-muted-foreground/50" />
                  Main dashboard
                </Link>
                {otherRoles.map((ur) => {
                  let slug = ur.role.name.toLowerCase().replace(/\s+/g, "-");
                  let displayName = ur.role.name;
                  if (slug === "delivery-manager" || slug === "delivery_manager" || slug === "tmg" || slug === "approver") {
                    slug = "approval-workspace";
                    displayName = "Approver";
                  }
                  return (
                    <Link
                      key={ur.role.name}
                      href={`/dashboard/${slug}`}
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs capitalize text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <span className="size-1.5 rounded-full bg-primary" />
                      {displayName} view
                    </Link>
                  );
                })}

                <div className="my-1 h-px bg-border" />

                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-destructive/85 transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="size-3.5" />
                    Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main content body */}
      <div className="relative flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-64">
        {/* ambient aurora behind the top of the content */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-80"
          style={{
            backgroundImage:
              "radial-gradient(70% 100% at 30% 0%, color-mix(in oklch, var(--primary), transparent 88%), transparent 70%)",
          }}
        />

        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
