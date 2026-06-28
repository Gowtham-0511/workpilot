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
  | "delivery-manager"
  | "employee"
  | "finance"
  | "tmg"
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

  "delivery-manager": {
    subtitle: "Delivery Management",
    roleLabel: "Delivery Manager",
    homeHref: "/dashboard/delivery-manager",
    navGroups: [
      {
        label: null,
        items: [
          {
            name: "Dashboard",
            href: "/dashboard/delivery-manager",
            icon: LayoutDashboard,
          },
          {
            name: "My Projects",
            href: "/dashboard/delivery-manager/projects",
            icon: Briefcase,
          },
          {
            name: "Pending Approvals",
            href: "/dashboard/approvals",
            icon: CheckSquare,
          },
          {
            name: "Resource Requests",
            href: "/dashboard/delivery-manager/resource-requests",
            icon: UserPlus,
          },
          {
            name: "Utilization",
            href: "/dashboard/delivery-manager/utilization",
            icon: TrendingUp,
          },
          {
            name: "Project Reports",
            href: "/dashboard/delivery-manager/reports",
            icon: BarChart3,
          },
          {
            name: "Release Resource",
            href: "/dashboard/delivery-manager/release",
            icon: UserMinus,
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
    ],
  },

  tmg: {
    subtitle: "Resource Management",
    roleLabel: "Resource Officer",
    homeHref: "/dashboard/tmg",
    navGroups: [
      {
        label: null,
        items: [
          { name: "Overview", href: "/dashboard/tmg", icon: LayoutDashboard },
          { name: "Bench Employees", href: "/dashboard/tmg/bench", icon: Users },
          {
            name: "Employee Allocation",
            href: "/dashboard/tmg/allocation",
            icon: UserCheck,
          },
          {
            name: "Resource Requests",
            href: "/dashboard/tmg/requests",
            icon: ClipboardList,
          },
          {
            name: "Project Allocations",
            href: "/dashboard/tmg/projects",
            icon: Briefcase,
          },
          {
            name: "Approval Center",
            href: "/dashboard/approvals",
            icon: CheckSquare,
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
