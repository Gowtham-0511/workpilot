import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Globe,
  Building2,
  ListChecks,
  GitBranch,
  Settings,
  FileCode,
  Briefcase,
  CheckSquare,
  UserPlus,
  TrendingUp,
  BarChart3,
  UserMinus,
  Clock,
  FolderKanban,
  PieChart,
  Scale,
  CalendarDays,
  Receipt,
  Bell,
  UserCheck,
  ClipboardList,
  FileText,
  Coins,
} from "lucide-react";

export type NavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string | null;
  items: NavItem[];
};

export type RoleConfig = {
  /** Shown under the brand wordmark, e.g. "Admin Console". */
  subtitle: string;
  /** Shown under the signed-in user's name, e.g. "Administrator". */
  roleLabel: string;
  /** Landing route for this role. */
  homeHref: string;
  navGroups: NavGroup[];
};

export type RoleKey =
  | "admin"
  | "approval-workspace"
  | "employee"
  | "finance"
  | "approvals"
  | "executive";

export type NavContext = {
  /** Server-resolved: the user has someone to approve for (see hasTimesheetApprovalDuties). */
  hasApprovalDuties: boolean;
};

export function getNavGroupsForUser(
  userRoles: { role: { name: string } }[],
  { hasApprovalDuties }: NavContext,
): NavGroup[] {
  const roleNames = userRoles.map((ur) => ur.role.name.toLowerCase().trim());
  const hasRole = (role: string) => roleNames.includes(role.toLowerCase());

  const groups: NavGroup[] = [];

  // 1. Employee Navigation (For all users)
  groups.push({
    label: null,
    items: [
      {
        name: "Dashboard",
        href: "/dashboard/employee",
        icon: LayoutDashboard,
      },
      {
        name: "My Timesheets",
        href: "/dashboard/employee/timesheets",
        icon: Clock,
      },
      {
        name: "Projects & Allocations",
        href: "/dashboard/employee/projects",
        icon: FolderKanban,
      },
      { name: "Leave", href: "/dashboard/employee/leave", icon: CalendarDays },
      {
        name: "Expenses",
        href: "/dashboard/employee/expenses",
        icon: Receipt,
      },
    ],
  });

  // 2. Approver / Delivery Manager / TMG Navigation
  const isApprover =
    hasRole("delivery manager") ||
    hasRole("delivery_manager") ||
    hasRole("tmg") ||
    hasRole("approver");

  // Users without an approver role can still be approvers through project leadership,
  // direct reports, assigned requests, or delegation; only they get the inbox link.
  if (!isApprover && !hasRole("admin") && hasApprovalDuties) {
    groups.push({ label: "Approvals", items: [{ name: "Pending Approvals", href: "/dashboard/approvals", icon: ClipboardList }] });
  }

  if (isApprover) {
    groups.push({
      label: "Approvals & Delivery",
      items: [
        {
          name: "Pending Approvals",
          href: "/dashboard/approvals",
          icon: CheckSquare,
        },
        {
          name: "Delivery Projects",
          href: "/dashboard/approval-workspace/projects",
          icon: Briefcase,
        },
        {
          name: "Delivery Reports",
          href: "/dashboard/approval-workspace/reports",
          icon: BarChart3,
        },
      ],
    });
  }

  // 3. Finance Navigation
  if (hasRole("finance") || hasRole("finance specialist") || hasRole("finance_specialist")) {
    groups.push({
      label: "Finance",
      items: [
        {
          name: "Finance Overview",
          href: "/dashboard/finance",
          icon: LayoutDashboard,
        },
        { name: "Billing", href: "/dashboard/finance/billing", icon: Receipt },
        { name: "Rate Cards", href: "/dashboard/finance/billing-rates", icon: Coins },
        {
          name: "Invoices",
          href: "/dashboard/finance/invoices",
          icon: FileText,
        },
        {
          name: "Expenses",
          href: "/dashboard/finance/expenses",
          icon: ClipboardList,
        },
        {
          name: "Clients",
          href: "/dashboard/finance/clients",
          icon: Briefcase,
        },
        {
          name: "Projects",
          href: "/dashboard/finance/projects",
          icon: FolderKanban,
        },
        { name: "Task catalog", href: "/dashboard/finance/tasks", icon: ListChecks },
        { name: "Approval Workflows", href: "/dashboard/finance/workflows", icon: ClipboardList },
        { name: "Master Data", href: "/dashboard/finance/lookups", icon: ListChecks },
        {
          name: "Allocations",
          href: "/dashboard/finance/allocations",
          icon: Scale,
        },
        {
          name: "Users",
          href: "/dashboard/finance/users",
          icon: Users,
        },
        {
          name: "Revenue",
          href: "/dashboard/finance/revenue",
          icon: TrendingUp,
        },
        {
          name: "Exchange Rates",
          href: "/dashboard/finance/exchange-rates",
          icon: Globe,
        },
        {
          name: "Timesheet Approvals",
          href: "/dashboard/finance/timesheet-approvals",
          icon: Clock,
        },
        {
          name: "Reports",
          href: "/dashboard/finance/reports",
          icon: ClipboardList,
        },
      ],
    });
  }

  // 4. Executive Navigation
  if (hasRole("executive") || hasRole("vp") || hasRole("director")) {
    groups.push({
      label: "Executive Insights",
      items: [
        {
          name: "Executive Dashboard",
          href: "/dashboard/executive",
          icon: LayoutDashboard,
        },
        {
          name: "Delivery Health",
          href: "/dashboard/executive/projects",
          icon: Briefcase,
        },
        {
          name: "Resource Analytics",
          href: "/dashboard/executive/resources",
          icon: Users,
        },
        {
          name: "Revenue Analytics",
          href: "/dashboard/executive/revenue",
          icon: TrendingUp,
        },
        {
          name: "Executive Utilization",
          href: "/dashboard/executive/utilization",
          icon: BarChart3,
        },
        {
          name: "Bench Analytics",
          href: "/dashboard/executive/bench",
          icon: UserMinus,
        },
        {
          name: "Timesheet Compliance",
          href: "/dashboard/executive/compliance",
          icon: Clock,
        },
      ],
    });
  }

  // 5. Admin Navigation
  if (hasRole("admin") || hasRole("administrator")) {
    groups.push({
      label: "Administration",
      items: [
        { name: "Admin Overview", href: "/dashboard/admin", icon: LayoutDashboard },
        { name: "Users", href: "/dashboard/admin/users", icon: Users },
        {
          name: "Roles & Permissions",
          href: "/dashboard/admin/roles",
          icon: ShieldCheck,
        },
        {
          name: "Countries & Policies",
          href: "/dashboard/admin/countries",
          icon: Globe,
        },
        {
          name: "Organization Units",
          href: "/dashboard/admin/organization",
          icon: Building2,
        },
        {
          name: "System Lookups",
          href: "/dashboard/admin/lookups",
          icon: ListChecks,
        },
        {
          name: "Configuration",
          href: "/dashboard/admin/configuration",
          icon: Settings,
        },
        {
          name: "Audit Logs",
          href: "/dashboard/admin/audit-logs",
          icon: FileCode,
        },
      ],
    });
  }

  return groups;
}

export const NAV_CONFIG: Record<RoleKey, RoleConfig> = {
  admin: {
    subtitle: "Admin Console",
    roleLabel: "Administrator",
    homeHref: "/dashboard/admin",
    navGroups: [
      {
        label: null,
        items: [
          { name: "Overview", href: "/dashboard/admin", icon: LayoutDashboard },
        ],
      },
      {
        label: "People & Access",
        items: [
          { name: "Users", href: "/dashboard/admin/users", icon: Users },
          {
            name: "Roles & Permissions",
            href: "/dashboard/admin/roles",
            icon: ShieldCheck,
          },
        ],
      },
      {
        label: "Organization",
        items: [
          {
            name: "Countries & Policies",
            href: "/dashboard/admin/countries",
            icon: Globe,
          },
          {
            name: "Organization Units",
            href: "/dashboard/admin/organization",
            icon: Building2,
          },
        ],
      },
      {
        label: "System",
        items: [
          {
            name: "System Lookups",
            href: "/dashboard/admin/lookups",
            icon: ListChecks,
          },
          {
            name: "Configuration",
            href: "/dashboard/admin/configuration",
            icon: Settings,
          },
          {
            name: "Audit Logs",
            href: "/dashboard/admin/audit-logs",
            icon: FileCode,
          },
        ],
      },
    ],
  },

  "approval-workspace": {
    subtitle: "Approval Workspace",
    roleLabel: "Approver",
    homeHref: "/dashboard/approval-workspace",
    navGroups: [
      {
        label: null,
        items: [
          {
            name: "Dashboard",
            href: "/dashboard/approval-workspace",
            icon: LayoutDashboard,
          },
          {
            name: "My Projects",
            href: "/dashboard/approval-workspace/projects",
            icon: Briefcase,
          },
          {
            name: "Pending Approvals",
            href: "/dashboard/approvals",
            icon: CheckSquare,
          },
          {
            name: "Project Reports",
            href: "/dashboard/approval-workspace/reports",
            icon: BarChart3,
          },
        ],
      },
    ],
  },

  employee: {
    subtitle: "Employee Portal",
    roleLabel: "Employee",
    homeHref: "/dashboard/employee",
    navGroups: [
      {
        label: null,
        items: [
          {
            name: "Dashboard",
            href: "/dashboard/employee",
            icon: LayoutDashboard,
          },
          {
            name: "My Timesheets",
            href: "/dashboard/employee/timesheets",
            icon: Clock,
          },
          {
            name: "Projects & Allocations",
            href: "/dashboard/employee/projects",
            icon: FolderKanban,
          },
          { name: "Leave", href: "/dashboard/employee/leave", icon: CalendarDays },
          {
            name: "Expenses",
            href: "/dashboard/employee/expenses",
            icon: Receipt,
          },
        ],
      },
    ],
  },

  finance: {
    subtitle: "Finance Portal",
    roleLabel: "Finance Specialist",
    homeHref: "/dashboard/finance",
    navGroups: [
      {
        label: null,
        items: [
          {
            name: "Overview",
            href: "/dashboard/finance",
            icon: LayoutDashboard,
          },
          { name: "Billing", href: "/dashboard/finance/billing", icon: Receipt },
          { name: "Rate Cards", href: "/dashboard/finance/billing-rates", icon: Coins },
          {
            name: "Invoices",
            href: "/dashboard/finance/invoices",
            icon: FileText,
          },
          {
            name: "Expenses",
            href: "/dashboard/finance/expenses",
            icon: ClipboardList,
          },
          {
            name: "Clients",
            href: "/dashboard/finance/clients",
            icon: Briefcase,
          },
          {
            name: "Projects",
            href: "/dashboard/finance/projects",
            icon: FolderKanban,
          },
        { name: "Task catalog", href: "/dashboard/finance/tasks", icon: ListChecks },
        { name: "Approval Workflows", href: "/dashboard/finance/workflows", icon: ClipboardList },
        { name: "Master Data", href: "/dashboard/finance/lookups", icon: ListChecks },
          {
            name: "Allocations",
            href: "/dashboard/finance/allocations",
            icon: Scale,
          },
          {
            name: "Users",
            href: "/dashboard/finance/users",
            icon: Users,
          },
          {
            name: "Revenue",
            href: "/dashboard/finance/revenue",
            icon: TrendingUp,
          },
          {
            name: "Exchange Rates",
            href: "/dashboard/finance/exchange-rates",
            icon: Globe,
          },
          {
            name: "Reports",
            href: "/dashboard/finance/reports",
            icon: ClipboardList,
          },
        ],
      },
      {
        label: "Approvals",
        items: [
          {
            name: "Timesheet Approvals",
            href: "/dashboard/finance/timesheet-approvals",
            icon: Clock,
          },
          {
            name: "Leave Approvals",
            href: "/dashboard/finance/leave-approvals",
            icon: CalendarDays,
          },
        ],
      },
    ],
  },

  approvals: {
    subtitle: "Approvals",
    roleLabel: "Approver",
    homeHref: "/dashboard/approvals",
    navGroups: [
      {
        label: null,
        items: [
          {
            name: "Approval Center",
            href: "/dashboard/approvals",
            icon: CheckSquare,
          },
        ],
      },
    ],
  },
  executive: {
    subtitle: "Executive Insights",
    roleLabel: "Executive / VP",
    homeHref: "/dashboard/executive",
    navGroups: [
      {
        label: null,
        items: [
          { name: "Executive Dashboard", href: "/dashboard/executive", icon: LayoutDashboard },
          { name: "Organization", href: "/dashboard/executive/organization", icon: Building2 },
          { name: "Delivery Health", href: "/dashboard/executive/projects", icon: Briefcase },
          { name: "Resource Analytics", href: "/dashboard/executive/resources", icon: Users },
          { name: "Revenue Analytics", href: "/dashboard/executive/revenue", icon: TrendingUp },
          { name: "Utilization", href: "/dashboard/executive/utilization", icon: BarChart3 },
          { name: "Bench Analytics", href: "/dashboard/executive/bench", icon: UserMinus },
          { name: "Timesheet Compliance", href: "/dashboard/executive/compliance", icon: Clock },
          { name: "Reports & Exports", href: "/dashboard/executive/reports", icon: ClipboardList },
        ],
      },
    ],
  },
};
