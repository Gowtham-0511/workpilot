"use client";

import React, { useState, useEffect } from "react";
import { withBasePath } from "@/lib/basePath";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { NAV_CONFIG, getNavGroupsForUser, type RoleKey } from "@/components/dashboard/nav-config";
import { signOutAction } from "@/actions/auth-actions";

interface DashboardShellProps {
  roleKey: RoleKey;
  userDisplayName: string;
  userRoles: {
    role: {
      name: string;
    };
  }[];
  /** Resolved on the server with hasTimesheetApprovalDuties. */
  hasApprovalDuties: boolean;
  children: React.ReactNode;
}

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
        const response = await fetch(withBasePath("/api/user/photo"));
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

function BrandMark({ subtitle, isCollapsed }: { subtitle: string; isCollapsed?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", isCollapsed && "justify-center")}>
      <span className="inline-flex items-center justify-center rounded-lg bg-white p-1.5 shadow-sm ring-1 ring-black/5 shrink-0">
        <Image
          src="/systechlogo.png"
          alt="Systech"
          width={251}
          height={231}
          priority
          className="h-6 w-auto"
        />
      </span>
      {!isCollapsed && (
        <div className="flex flex-col min-w-0">
          <span className="font-display text-sm font-semibold leading-none tracking-tight text-foreground truncate">
            Chronos
          </span>
          <span className="mt-1 font-clock text-[0.6rem] font-medium uppercase tracking-[0.2em] text-primary truncate">
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
}

export default function DashboardShell({
  roleKey,
  userDisplayName,
  userRoles,
  hasApprovalDuties,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Read collapsed preference from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("workpilot_sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("workpilot_sidebar_collapsed", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Compute navigation groups directly from the user's assigned roles
  const navGroups = getNavGroupsForUser(userRoles, { hasApprovalDuties });

  // Derive primary role display label
  const primaryRoleDisplay = userRoles.length > 0
    ? userRoles.map((ur) => ur.role.name).join(", ")
    : "Employee";

  const isItemActive = (href: string) => {
    if (pathname === href) return true;
    // Only match prefixes for nested subpages (e.g. /dashboard/admin/users/[id]),
    // not for base overview hubs that have sibling nav items.
    const sectionHubs = [
      "/dashboard",
      "/dashboard/employee",
      "/dashboard/admin",
      "/dashboard/finance",
      "/dashboard/approval-workspace",
      "/dashboard/approvals",
      "/dashboard/executive",
    ];
    if (sectionHubs.includes(href)) {
      return false;
    }
    return pathname.startsWith(href + "/");
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground lg:flex-row">
      {/* azure instrument accent at the very top edge */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur lg:hidden">
        <BrandMark subtitle="Workforce Platform" />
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
          "fixed bottom-0 left-0 top-16 z-20 flex flex-col border-r border-border bg-card p-4 transition-all duration-300 ease-in-out lg:top-0 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          isCollapsed ? "lg:w-20 lg:p-3" : "w-64"
        )}
      >
        {/* Brand & Collapse toggle (desktop) */}
        <div className={cn(
          "mb-3 hidden h-16 shrink-0 items-center border-b border-border pb-4 lg:flex",
          isCollapsed ? "justify-center px-0" : "justify-between px-2"
        )}>
          <BrandMark subtitle="Workforce Platform" isCollapsed={isCollapsed} />
          {!isCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="inline-flex size-7 items-center justify-center rounded-md border border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
        </div>

        {/* Collapsed expand button on desktop */}
        {isCollapsed && (
          <div className="hidden lg:flex justify-center pb-2">
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="inline-flex size-7 items-center justify-center rounded-md border border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav className="wp-scroll -mr-1 flex-1 overflow-y-auto py-2 pr-1">
          {navGroups.map((group, gi) => (
            <div
              key={group.label ?? `group-${gi}`}
              className={gi > 0 ? "mt-5" : ""}
            >
              {group.label && !isCollapsed && (
                <p className="mb-1.5 px-3 font-clock text-[0.6rem] font-medium uppercase tracking-[0.18em] text-muted-foreground/70">
                  {group.label}
                </p>
              )}
              {group.label && isCollapsed && (
                <div className="my-2 border-t border-border/60 mx-2" />
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isItemActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      // Prefetching every sidebar page would render all of them on the server at once.
                      prefetch={false}
                      onClick={() => setIsOpen(false)}
                      title={isCollapsed ? item.name : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                        isCollapsed ? "justify-center px-0 py-2.5" : "",
                        isActive
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {isActive && (
                        <span className={cn(
                          "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary",
                          isCollapsed && "left-0.5"
                        )} />
                      )}
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : "text-muted-foreground/80 group-hover:text-foreground"
                        )}
                      />
                      {!isCollapsed && <span className="truncate">{item.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: theme toggle + user dropdown (without clock) */}
        <div className="mt-auto shrink-0 border-t border-border pt-3 space-y-2">
          {/* Theme switcher */}
          {isCollapsed ? (
            <div className="flex justify-center">
              <ThemeToggle variant="icon" />
            </div>
          ) : (
            <ThemeToggle variant="segmented" />
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              aria-expanded={isDropdownOpen}
              aria-haspopup="menu"
              title={isCollapsed ? `${userDisplayName} (${primaryRoleDisplay})` : undefined}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors",
                isCollapsed && "justify-center px-0 py-2",
                isDropdownOpen
                  ? "border-border bg-accent"
                  : "border-transparent hover:border-border hover:bg-muted/40"
              )}
            >
              <UserAvatar displayName={userDisplayName} />
              {!isCollapsed && (
                <>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-foreground">
                      {userDisplayName}
                    </span>
                    <span className="truncate font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground" title={primaryRoleDisplay}>
                      {primaryRoleDisplay}
                    </span>
                  </div>
                  {isDropdownOpen ? (
                    <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                  )}
                </>
              )}
            </button>

            {isDropdownOpen && (
              <div
                role="menu"
                className={cn(
                  "wp-scroll absolute bottom-full z-30 mb-1.5 overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-xl animate-in fade-in slide-in-from-bottom-1",
                  isCollapsed ? "left-full bottom-0 ml-2 w-56" : "left-0 right-0"
                )}
              >
                <div className="px-2.5 py-2 border-b border-border/60">
                  <p className="text-xs font-semibold text-foreground truncate">{userDisplayName}</p>
                  <p className="text-[0.65rem] text-muted-foreground capitalize truncate">{primaryRoleDisplay}</p>
                </div>
                <form action={signOutAction} className="pt-1">
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-destructive/90 transition-colors hover:bg-destructive/10 hover:text-destructive"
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
      <div className={cn(
        "relative flex min-h-dvh min-w-0 flex-1 flex-col transition-all duration-300 ease-in-out",
        isCollapsed ? "lg:pl-20" : "lg:pl-64"
      )}>
        {/* ambient aurora behind the top of the content */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-80"
          style={{
            backgroundImage:
              "radial-gradient(70% 100% at 30% 0%, color-mix(in oklch, var(--primary), transparent 88%), transparent 70%)",
          }}
        />

        <main className={cn("relative z-10 mx-auto w-full min-w-0 flex-1 p-4 sm:p-6 lg:p-8", pathname === "/dashboard/finance/users" ? "max-w-[1600px]" : "max-w-7xl")}>
          {children}
        </main>
      </div>
    </div>
  );
}
