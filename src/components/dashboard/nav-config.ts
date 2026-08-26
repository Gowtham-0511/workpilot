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
  UserCircle,
  UserCheck,
  ClipboardList,
  FileText,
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
            name: "Approval Workflows",
            href: "/dashboard/admin/workflows",
            icon: GitBranch,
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
            name: "Utilization",
            href: "/dashboard/approval-workspace/utilization",
            icon: TrendingUp,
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
            name: "My Projects",
            href: "/dashboard/employee/projects",
            icon: FolderKanban,
          },
          {
            name: "My Allocations",
            href: "/dashboard/employee/allocations",
            icon: PieChart,
          },
          { name: "Leave", href: "/dashboard/employee/leave", icon: CalendarDays },
          {
            name: "Expenses",
            href: "/dashboard/employee/expenses",
            icon: Receipt,
          },
          {
            name: "Profile",
            href: "/dashboard/employee/profile",
            icon: UserCircle,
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
          {
            name: "Allocations",
            href: "/dashboard/finance/allocations",
            icon: Scale,
          },
          {
            name: "Release Resource",
            href: "/dashboard/finance/release",
            icon: UserMinus,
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
            name: "System Lookups",
            href: "/dashboard/finance/lookups",
            icon: ListChecks,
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
