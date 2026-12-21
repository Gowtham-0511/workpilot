"use client";

import React, { useState, useTransition } from "react";
import {
  upsertUser,
  importEmployees,
  bulkUpdateReportingManagers,
  setUserActiveStatus,
} from "../actions/admin";
import {
  Search,
  Edit2,
  UserPlus,
  Loader2,
  UserCheck,
  UserX,
  Power,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  ShieldCheck,
  Users2,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FilterX,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { IMPORT_HEADERS, importReferenceCsv, importTemplateCsv, rowsFromCsv } from "@/lib/users/importRules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface UserManagementClientProps {
  initialUsers: any[];
  countries: any[];
  departments: any[];
  designations: any[];
  roles: any[];
  hideRoles?: boolean;
  isFinanceView?: boolean;
}

// instrument-panel micro-label — mono, uppercase, wide tracking
const fieldLabel =
  "font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground";

const MANAGER_NONE = "__none__";

type SortField = "employee" | "employeeCode" | "email" | "department" | "status" | "country";
type SortOrder = "asc" | "desc";

// Status → dot + badge treatment. Kept outside render so colors stay in sync.
function statusMeta(status: string): { dot: string; badge: string } {
  switch (status) {
    case "ACTIVE":
      return {
        dot: "bg-success",
        badge: "border-success/30 bg-success/10 text-success",
      };
    case "ON_LEAVE":
      return {
        dot: "bg-warning",
        badge: "border-warning/30 bg-warning/10 text-warning",
      };
    case "TERMINATED":
      return {
        dot: "bg-destructive",
        badge: "border-destructive/30 bg-destructive/10 text-destructive",
      };
    default:
      return {
        dot: "bg-muted-foreground/50",
        badge: "border-border bg-muted text-muted-foreground",
      };
  }
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export default function UserManagementClient({
  initialUsers,
  countries,
  departments,
  designations,
  roles,
  hideRoles = false,
  isFinanceView = false,
}: UserManagementClientProps) {
  const [users, setUsers] = useState(initialUsers);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");

  // Sorting & Pagination State
  const [sortField, setSortField] = useState<SortField>("employeeCode");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [isPending, startTransition] = useTransition();

  // Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // CSV Import Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [csvFileContent, setCsvFileContent] = useState("");
  const [importReport, setImportReport] = useState<any | null>(null);

  // Bulk Edit State
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkManagerId, setBulkManagerId] = useState("");
  const [bulkErrorMsg, setBulkErrorMsg] = useState("");
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState("");

  // Confirmation Modal State (replaces window.confirm/alert)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    user: any | null;
    isDeactivating: boolean;
    error?: string;
  }>({
    isOpen: false,
    user: null,
    isDeactivating: true,
  });

  const [formData, setFormData] = useState({
    employeeCode: "",
    firstName: "",
    lastName: "",
    displayName: "",
    email: "",
    phone: "",
    employmentType: "FULL_TIME",
    status: "ACTIVE",
    joiningDate: new Date().toISOString().split("T")[0],
    exitDate: "",
    isActive: true,
    canManageProjects: false,
    countryId: countries[0]?.id || "",
    departmentId: departments[0]?.id || "",
    designationId: designations[0]?.id || "",
    roleIds: [] as string[],
    managerId: "",
  });

  // Toggle Sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
    setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDeptFilter("ALL");
    setRoleFilter("ALL");
    setCountryFilter("ALL");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm !== "" ||
    statusFilter !== "ALL" ||
    deptFilter !== "ALL" ||
    roleFilter !== "ALL" ||
    countryFilter !== "ALL";

  // Filtered & Sorted Users
  const filteredUsers = React.useMemo(() => {
    const list = users.filter((user) => {
      const fullName =
        `${user.firstName} ${user.lastName} ${user.displayName}`.toLowerCase();
      const matchesSearch =
        fullName.includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" || user.status === statusFilter;
      const matchesDept =
        deptFilter === "ALL" || user.departmentId === deptFilter;
      const matchesCountry =
        countryFilter === "ALL" || user.countryId === countryFilter;
      const matchesRole =
        roleFilter === "ALL" ||
        user.userRoles?.some((ur: any) => ur.roleId === roleFilter);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDept &&
        matchesCountry &&
        matchesRole
      );
    });

    list.sort((a, b) => {
      let aVal = "";
      let bVal = "";

      switch (sortField) {
        case "employee":
          aVal = (a.displayName || `${a.firstName} ${a.lastName}`).toLowerCase();
          bVal = (b.displayName || `${b.firstName} ${b.lastName}`).toLowerCase();
          break;
        case "employeeCode":
          aVal = (a.employeeCode || "").toLowerCase();
          bVal = (b.employeeCode || "").toLowerCase();
          break;
        case "email":
          aVal = (a.email || "").toLowerCase();
          bVal = (b.email || "").toLowerCase();
          break;
        case "department":
          aVal = (a.department?.name || "").toLowerCase();
          bVal = (b.department?.name || "").toLowerCase();
          break;
        case "status":
          aVal = (a.status || "").toLowerCase();
          bVal = (b.status || "").toLowerCase();
          break;
        case "country":
          aVal = (a.country?.name || "").toLowerCase();
          bVal = (b.country?.name || "").toLowerCase();
          break;
      }

      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }, [
    users,
    searchTerm,
    statusFilter,
    deptFilter,
    roleFilter,
    countryFilter,
    sortField,
    sortOrder,
  ]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + pageSize);

  // The employee currently open in the edit dialog
  const editingUser = editUserId
    ? users.find((u) => u.id === editUserId)
    : null;

  const openAddModal = () => {
    setEditUserId(null);
    setFormData({
      employeeCode: "",
      firstName: "",
      lastName: "",
      displayName: "",
      email: "",
      phone: "",
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      joiningDate: new Date().toISOString().split("T")[0],
      exitDate: "",
      isActive: true,
      canManageProjects: false,
      countryId: countries[0]?.id || "",
      departmentId: departments[0]?.id || "",
      designationId: designations[0]?.id || "",
      roleIds: [],
      managerId: "",
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (user: any) => {
    setEditUserId(user.id);

    // Find active manager relationship
    const activeReporting = user.employeeReporting?.find((r: any) => r.isActive);
    const activeManagerId = activeReporting ? activeReporting.managerId : "";

    setFormData({
      employeeCode: user.employeeCode,
      firstName: user.firstName,
      lastName: user.lastName,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone || "",
      employmentType: user.employmentType,
      status: user.status,
      joiningDate: user.joiningDate ? new Date(user.joiningDate).toISOString().split("T")[0] : "",
      exitDate: user.exitDate ? new Date(user.exitDate).toISOString().split("T")[0] : "",
      isActive: user.isActive,
      canManageProjects: user.canManageProjects,
      countryId: user.countryId,
      departmentId: user.departmentId,
      designationId: user.designationId,
      roleIds: user.userRoles?.map((ur: any) => ur.roleId) || [],
      managerId: activeManagerId,
    });
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const handleOpenConfirmModal = (user: any) => {
    const isCurrentlyActive = user.isActive && user.status !== "TERMINATED";
    setConfirmModal({
      isOpen: true,
      user,
      isDeactivating: isCurrentlyActive,
      error: undefined,
    });
  };

  const handleExecuteStatusChange = () => {
    if (!confirmModal.user) return;
    const user = confirmModal.user;
    const newActiveState = !confirmModal.isDeactivating;

    startTransition(async () => {
      const result = await setUserActiveStatus({
        userId: user.id,
        isActive: newActiveState,
        status: newActiveState ? undefined : "TERMINATED",
        exitDate: newActiveState ? null : user.exitDate || new Date().toISOString(),
      });

      if (result.success) {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        window.location.reload();
      } else {
        setConfirmModal((prev) => ({
          ...prev,
          error: result.error || "Failed to update employee status.",
        }));
      }
    });
  };

  const handleRoleToggle = (roleId: string) => {
    setFormData((prev) => {
      const isSelected = prev.roleIds.includes(roleId);
      const newRoleIds = isSelected
        ? prev.roleIds.filter((id) => id !== roleId)
        : [...prev.roleIds, roleId];
      return { ...prev, roleIds: newRoleIds };
    });
  };

  const toggleSelectUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const toggleSelectAllUsers = () => {
    const allFilteredIds = filteredUsers.map((u) => u.id);
    const areAllSelected = allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedUserIds.includes(id));

    if (areAllSelected) {
      setSelectedUserIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      setSelectedUserIds((prev) => {
        const union = new Set([...prev, ...allFilteredIds]);
        return Array.from(union);
      });
    }
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBulkErrorMsg("");
    setBulkSuccessMsg("");

    if (selectedUserIds.length === 0) {
      setBulkErrorMsg("No employees selected.");
      return;
    }

    startTransition(async () => {
      const result = await bulkUpdateReportingManagers(
        selectedUserIds,
        bulkManagerId === MANAGER_NONE ? null : bulkManagerId
      );

      if (result.success) {
        setBulkSuccessMsg("Reporting managers updated successfully!");
        setTimeout(() => {
          setIsBulkModalOpen(false);
          setSelectedUserIds([]);
          window.location.reload();
        }, 1000);
      } else {
        setBulkErrorMsg(result.error || "Failed to update reporting managers.");
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (
      !formData.employeeCode ||
      !formData.firstName ||
      !formData.lastName ||
      !formData.email
    ) {
      setErrorMsg("Please fill in all required fields.");
      return;
    }

    startTransition(async () => {
      const result = await upsertUser({
        id: editUserId || undefined,
        ...formData,
        exitDate: formData.exitDate || null,
        employmentType: formData.employmentType as any,
        status: formData.status as any,
      });

      if (result.success) {
        setSuccessMsg(
          editUserId
            ? "User updated successfully!"
            : "User created successfully!"
        );
        setTimeout(() => {
          setIsModalOpen(false);
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(result.error || "Failed to save user.");
      }
    });
  };

  // CSV Export Trigger
  const exportToCSV = () => {
    const headers = [
      "Employee Code",
      "First Name",
      "Last Name",
      "Display Name",
      "Email",
      "Phone",
      "Employment Type",
      "Status",
      "Joining Date",
      "Country Code",
      "Department Code",
      "Designation Name",
    ];

    const rows = filteredUsers.map((u) => [
      u.employeeCode,
      u.firstName,
      u.lastName,
      u.displayName,
      u.email,
      u.phone || "",
      u.employmentType,
      u.status,
      new Date(u.joiningDate).toISOString().split("T")[0],
      u.country?.code || "",
      u.department?.code || "",
      u.designation?.name || "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        headers.join(","),
        ...rows.map((r) => r.map((val) => `"${val}"`).join(",")),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `employees_export_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Import Parse
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setCsvFileContent(event.target?.result as string);
    };
    reader.readAsText(file);
  };

  const [importError, setImportError] = useState("");

  const downloadCsv = (fileName: string, content: string) => {
    const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    setImportError("");
    if (!csvFileContent) {
      setImportError("Please upload a CSV file first.");
      return;
    }

    const { rows, missingHeaders } = rowsFromCsv(csvFileContent);
    if (missingHeaders.length > 0) {
      setImportError(`The file is missing these columns: ${missingHeaders.join(", ")}. Download the template to get the right headers.`);
      return;
    }
    if (rows.length === 0) {
      setImportError("CSV contains no rows.");
      return;
    }

    startTransition(async () => {
      const res = await importEmployees(rows);
      if (res.success) {
        setImportReport(res);
      } else {
        setImportError(res.error || "Failed to process import file.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Controls: Search, Filters & Action Buttons */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search code, name or email…"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 pl-9"
            />
          </div>

          {/* Department Filter */}
          <Select
            value={deptFilter}
            onValueChange={(val) => {
              setDeptFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger size="sm" className="h-9 min-w-[9.5rem]">
              <SelectValue placeholder="All Departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Departments</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Role Filter */}
          {!hideRoles && (
            <Select
              value={roleFilter}
              onValueChange={(val) => {
                setRoleFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger size="sm" className="h-9 min-w-[8.5rem]">
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Roles</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Country Filter */}
          <Select
            value={countryFilter}
            onValueChange={(val) => {
              setCountryFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger size="sm" className="h-9 min-w-[8.5rem]">
              <SelectValue placeholder="All Countries" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Countries</SelectItem>
              {countries.map((country) => (
                <SelectItem key={country.id} value={country.id}>
                  {country.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Status Filter */}
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger size="sm" className="h-9 min-w-[8.5rem]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="INACTIVE">Inactive</SelectItem>
              <SelectItem value="ON_LEAVE">On Leave</SelectItem>
              <SelectItem value="TERMINATED">Terminated</SelectItem>
            </SelectContent>
          </Select>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              title="Reset all filters"
            >
              <FilterX className="size-3.5 mr-1" />
              Reset
            </Button>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 ml-auto">
            {isFinanceView && selectedUserIds.length > 0 && (
              <Button
                variant="default"
                size="sm"
                className="bg-violet-600 hover:bg-violet-700 text-white"
                onClick={() => {
                  setBulkManagerId(MANAGER_NONE);
                  setBulkErrorMsg("");
                  setBulkSuccessMsg("");
                  setIsBulkModalOpen(true);
                }}
              >
                <Users2 className="size-4 mr-1.5" />
                Bulk Edit Manager ({selectedUserIds.length})
              </Button>
            )}
            {!isFinanceView && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
                title="Import from CSV"
              >
                <Upload className="size-3.5 mr-1" /> Import
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              title="Export list to CSV"
            >
              <Download className="size-3.5 mr-1" /> Export
            </Button>
            <Button size="sm" onClick={openAddModal}>
              <UserPlus className="size-3.5 mr-1" /> Add Employee
            </Button>
          </div>
        </div>
      </div>

      {/* Results & Sorting Header Meta */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-1 gap-2">
        <p className="font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
          Showing {filteredUsers.length === 0 ? 0 : startIndex + 1}–
          {Math.min(startIndex + pageSize, filteredUsers.length)} of {filteredUsers.length}{" "}
          {filteredUsers.length === 1 ? "employee" : "employees"}
          {filteredUsers.length !== users.length && ` (filtered from ${users.length} total)`}
        </p>

        <div className="flex items-center gap-2">
          <span className="font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
            Per page:
          </span>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => {
              setPageSize(Number(val));
              setCurrentPage(1);
            }}
          >
            <SelectTrigger size="sm" className="h-7 w-[70px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
                {isFinanceView && (
                  <TableHead className="w-[40px] px-4">
                    <Checkbox
                      checked={
                        paginatedUsers.length > 0 &&
                        paginatedUsers.every((u) => selectedUserIds.includes(u.id))
                      }
                      onCheckedChange={toggleSelectAllUsers}
                    />
                  </TableHead>
                )}
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => handleSort("employee")}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-foreground transition-colors group"
                  >
                    Employee
                    {sortField === "employee" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="size-3 text-primary" />
                      ) : (
                        <ArrowDown className="size-3 text-primary" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3 opacity-40 group-hover:opacity-100" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => handleSort("email")}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-foreground transition-colors group"
                  >
                    Contact
                    {sortField === "email" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="size-3 text-primary" />
                      ) : (
                        <ArrowDown className="size-3 text-primary" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3 opacity-40 group-hover:opacity-100" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => handleSort("department")}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-foreground transition-colors group"
                  >
                    Department &amp; Role
                    {sortField === "department" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="size-3 text-primary" />
                      ) : (
                        <ArrowDown className="size-3 text-primary" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3 opacity-40 group-hover:opacity-100" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => handleSort("status")}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground/85 hover:text-foreground transition-colors group"
                  >
                    Status
                    {sortField === "status" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="size-3 text-primary" />
                      ) : (
                        <ArrowDown className="size-3 text-primary" />
                      )
                    ) : (
                      <ArrowUpDown className="size-3 opacity-40 group-hover:opacity-100" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="text-right font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedUsers.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={isFinanceView ? 6 : 5}
                    className="h-32 text-center align-middle"
                  >
                    <div className="flex flex-col items-center gap-1">
                      <UserCheck className="size-7 text-muted-foreground/40" />
                      <p className="text-sm font-medium text-foreground">
                        No employees found
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Adjust your filters or add a new employee profile.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedUsers.map((user) => {
                  const rolesText = user.userRoles
                    ?.map((ur: any) => ur.role?.name)
                    .join(", ");
                  const meta = statusMeta(user.status);
                  const isDeactivated = !user.isActive || user.status === "TERMINATED";
                  return (
                    <TableRow key={user.id} className="border-border hover:bg-muted/20">
                      {isFinanceView && (
                        <TableCell className="px-4 py-3 align-middle">
                          <Checkbox
                            checked={selectedUserIds.includes(user.id)}
                            onCheckedChange={() => toggleSelectUser(user.id)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-clock text-[0.7rem] font-semibold text-primary ring-1 ring-inset ring-primary/15">
                            {initials(user.displayName) || "—"}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-foreground">
                              {user.displayName}
                            </div>
                            <div className="font-clock text-[0.66rem] uppercase tracking-[0.12em] text-muted-foreground">
                              {user.employeeCode}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="truncate text-foreground">
                          {user.email}
                        </div>
                        {user.phone && (
                          <div className="text-xs text-muted-foreground">
                            {user.phone}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="text-foreground">
                          {user.department?.name || "No Dept"}
                        </div>
                        <div
                          className="mt-0.5 max-w-[220px] truncate text-xs text-muted-foreground"
                          title={rolesText}
                        >
                          {rolesText || "No Roles"}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant="outline"
                            className={cn("gap-1.5 w-fit", meta.badge)}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                meta.dot
                              )}
                            />
                            {user.status}
                          </Badge>
                          {user.exitDate && (
                            <span className="font-clock text-[0.62rem] text-muted-foreground">
                              Exit: {new Date(user.exitDate).toISOString().split("T")[0]}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(user)}
                          >
                            <Edit2 className="size-3.5 mr-1" /> {hideRoles ? "Edit Profile" : "Edit Roles"}
                          </Button>
                          <Button
                            variant={isDeactivated ? "outline" : "ghost"}
                            size="sm"
                            className={cn(
                              "h-8 px-2 text-xs",
                              isDeactivated
                                ? "text-success hover:text-success hover:bg-success/10"
                                : "text-destructive hover:text-destructive hover:bg-destructive/10"
                            )}
                            title={isDeactivated ? "Reactivate employee" : "Deactivate / Terminate employee"}
                            onClick={() => handleOpenConfirmModal(user)}
                            disabled={isPending}
                          >
                            <Power className="size-3.5 mr-1" />
                            {isDeactivated ? "Reactivate" : "Deactivate"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Footer */}
        {filteredUsers.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border px-4 py-3 bg-muted/20">
            <div className="text-xs text-muted-foreground">
              Page <span className="font-semibold text-foreground">{validCurrentPage}</span> of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(1)}
                disabled={validCurrentPage <= 1}
                title="First Page"
              >
                <ChevronsLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage <= 1}
                title="Previous Page"
              >
                <ChevronLeft className="size-4" />
              </Button>

              {/* Page numbers preview */}
              <div className="flex items-center gap-1 mx-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = validCurrentPage;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (validCurrentPage <= 3) {
                    pageNum = i + 1;
                  } else if (validCurrentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = validCurrentPage - 2 + i;
                  }

                  return (
                    <Button
                      key={pageNum}
                      variant={validCurrentPage === pageNum ? "default" : "outline"}
                      size="sm"
                      className="h-8 w-8 p-0 text-xs"
                      onClick={() => setCurrentPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage >= totalPages}
                title="Next Page"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(totalPages)}
                disabled={validCurrentPage >= totalPages}
                title="Last Page"
              >
                <ChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add & Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-border p-6">
            <DialogTitle className="flex items-center gap-2 font-display text-lg">
              {editUserId ? (
                <ShieldCheck className="size-5 text-primary" />
              ) : (
                <UserCheck className="size-5 text-primary" />
              )}
              {editUserId ? (hideRoles ? "Edit employee profile" : "Edit portal roles") : "Create employee profile"}
            </DialogTitle>
            <DialogDescription>
              {editUserId
                ? (hideRoles ? "Update profile information, reporting line, and exit date." : "Update which portal roles this employee can access.")
                : "Provision a new employee with department, designation, and portal roles."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="space-y-5 p-6">
              {editUserId && editingUser && (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-clock text-xs font-semibold text-primary ring-1 ring-inset ring-primary/15">
                    {initials(editingUser.displayName) || "—"}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {editingUser.displayName}
                    </div>
                    <div className="font-clock text-[0.66rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {editingUser.employeeCode} · {editingUser.email}
                    </div>
                  </div>
                </div>
              )}

              {(!editUserId || hideRoles) && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Employee Code *</Label>
                    <Input
                      required
                      disabled={!!editUserId}
                      value={formData.employeeCode}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          employeeCode: e.target.value,
                        }))
                      }
                      placeholder="EMP001"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Email Address *</Label>
                    <Input
                      type="email"
                      required
                      disabled={!!editUserId}
                      value={formData.email}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      placeholder="employee@example.com"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>First Name *</Label>
                    <Input
                      required
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          firstName: e.target.value,
                        }))
                      }
                      placeholder="John"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Last Name *</Label>
                    <Input
                      required
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          lastName: e.target.value,
                        }))
                      }
                      placeholder="Doe"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Display Name *</Label>
                    <Input
                      required
                      value={formData.displayName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          displayName: e.target.value,
                        }))
                      }
                      placeholder="John Doe"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Phone Number</Label>
                    <Input
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="+91 99999 99999"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Operating Country *</Label>
                    <Select
                      value={formData.countryId}
                      onValueChange={(v) =>
                        setFormData((prev) => ({ ...prev, countryId: v }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select country" />
                      </SelectTrigger>
                      <SelectContent>
                        {countries.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name} ({c.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Department *</Label>
                    <Select
                      value={formData.departmentId}
                      onValueChange={(v) =>
                        setFormData((prev) => ({ ...prev, departmentId: v }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Designation *</Label>
                    <Select
                      value={formData.designationId}
                      onValueChange={(v) =>
                        setFormData((prev) => ({ ...prev, designationId: v }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select designation" />
                      </SelectTrigger>
                      <SelectContent>
                        {designations.map((des) => (
                          <SelectItem key={des.id} value={des.id}>
                            {des.name} (L{des.level})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Reporting Manager</Label>
                    <Select
                      value={formData.managerId || MANAGER_NONE}
                      onValueChange={(v) =>
                        setFormData((prev) => ({
                          ...prev,
                          managerId: v === MANAGER_NONE ? "" : v,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="No Manager / Bench" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={MANAGER_NONE}>
                          No Manager / Bench
                        </SelectItem>
                        {users
                          .filter((u) => u.id !== editUserId)
                          .map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.displayName} ({u.employeeCode})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Employment Type</Label>
                    <Select
                      value={formData.employmentType}
                      onValueChange={(v) =>
                        setFormData((prev) => ({
                          ...prev,
                          employmentType: v,
                          canManageProjects: v === "INTERN" ? false : prev.canManageProjects,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FULL_TIME">Full Time</SelectItem>
                        <SelectItem value="PART_TIME">Part Time</SelectItem>
                        <SelectItem value="CONTRACT">Contract</SelectItem>
                        <SelectItem value="INTERN">Intern</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Employee Status</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(v) =>
                        setFormData((prev) => ({ ...prev, status: v }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACTIVE">Active</SelectItem>
                        <SelectItem value="INACTIVE">Inactive</SelectItem>
                        <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                        <SelectItem value="TERMINATED">Terminated</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Joining Date *</Label>
                    <Input
                      type="date"
                      required
                      value={formData.joiningDate}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          joiningDate: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={fieldLabel}>Exit Date (Optional)</Label>
                    <Input
                      type="date"
                      value={formData.exitDate}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          exitDate: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <label className={cn("flex select-none items-start gap-3 rounded-lg border border-border bg-background px-3 py-2.5", formData.employmentType === "INTERN" ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
                <Checkbox
                  checked={formData.canManageProjects}
                  disabled={formData.employmentType === "INTERN"}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, canManageProjects: Boolean(checked) }))
                  }
                  className="mt-0.5"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold leading-none text-foreground">Can Manage Projects</span>
                  <span className="mt-1 text-[10px] leading-tight text-muted-foreground">
                    {formData.employmentType === "INTERN"
                      ? "Not available for interns."
                      : "Can be chosen as a Project Manager or Delivery Manager. Turning this off does not remove them from current projects."}
                  </span>
                </div>
              </label>

              {/* Roles Selector */}
              {!hideRoles && (
                <div className="space-y-2">
                  <Label className={fieldLabel}>Assign Portal Roles</Label>
                  <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-muted/30 p-4 sm:grid-cols-2">
                    {roles.map((role) => {
                      const isChecked = formData.roleIds.includes(role.id);
                      return (
                        <label
                          key={role.id}
                          className={cn(
                            "flex cursor-pointer select-none items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors",
                            isChecked
                              ? "border-primary/50 bg-primary/10"
                              : "border-border bg-background hover:bg-accent"
                          )}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => handleRoleToggle(role.id)}
                            className="mt-0.5"
                          />
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold leading-none text-foreground">
                              {role.name}
                            </span>
                            {role.description && (
                              <span className="mt-1 text-[10px] leading-tight text-muted-foreground">
                                {role.description}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Result messaging */}
              {errorMsg && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
                  <CheckCircle2 className="size-3.5" />
                  {successMsg}
                </div>
              )}
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                {editUserId ? (isFinanceView ? "Save Changes" : "Save Roles") : "Save Employee"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog
        open={isImportModalOpen}
        onOpenChange={(open) => {
          setIsImportModalOpen(open);
          if (!open) {
            setImportReport(null);
            setCsvFileContent("");
          }
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <Upload className="size-5 text-primary" /> Bulk import employees
            </DialogTitle>
            <DialogDescription>
              Upload a CSV to provision multiple employee profiles at once.
            </DialogDescription>
          </DialogHeader>

          {!importReport ? (
            <div className="space-y-4">
              <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                <span className="block font-medium text-foreground">
                  Save your Excel sheet as CSV with these column headers:
                </span>
                <code className="block select-all overflow-x-auto rounded bg-background p-2 font-clock text-[10px] text-primary">
                  {IMPORT_HEADERS.join(",")}
                </code>
                <p>
                  <strong className="text-foreground">Department</strong> accepts the department code or its name, e.g.{" "}
                  {departments.slice(0, 3).map((d) => `${d.code} or ${d.name}`).join("; ") || "ENG or Engineering"}. Dates use YYYY-MM-DD or DD-MM-YYYY.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => downloadCsv("employee_import_template.csv", importTemplateCsv())}>
                    <Download /> Template
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => downloadCsv("employee_import_valid_values.csv", importReferenceCsv({ departments, designations, countries }))}
                  >
                    <Download /> Valid departments, designations &amp; countries
                  </Button>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 p-8">
                <FileSpreadsheet className="mb-3 size-8 text-muted-foreground" />
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="block text-xs text-muted-foreground file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/20"
                />
                {csvFileContent && (
                  <span className="mt-3 flex items-center gap-1 text-[10px] font-semibold text-success">
                    <CheckCircle2 className="size-3" /> File loaded successfully
                  </span>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsImportModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleImportSubmit} disabled={isPending}>
                  {isPending && <Loader2 className="animate-spin" />}
                  Start Import
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1 rounded-xl border border-success/30 bg-success/10 p-4 text-center">
                <span className="block font-clock text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground">
                  Successfully imported
                </span>
                <span className="font-display text-2xl font-semibold text-success">
                  {importReport.importedCount} Profiles
                </span>
              </div>

              {importReport.failedCount > 0 && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-destructive">
                    Failed records ({importReport.failedCount})
                  </span>
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border bg-background p-2 font-clock text-[10px] text-muted-foreground">
                    {importReport.errors.map((err: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex justify-between gap-3 border-b border-border/60 pb-1"
                      >
                        <span className="shrink-0 text-foreground">
                          Row {err.row} · {err.employeeCode}
                        </span>
                        <span className="text-destructive">{err.error}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setImportReport(null);
                    window.location.reload();
                  }}
                >
                  Close &amp; Reload List
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Edit Manager Dialog */}
      <Dialog open={isBulkModalOpen} onOpenChange={setIsBulkModalOpen}>
        <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:max-w-md">
          <DialogHeader className="border-b border-border p-6">
            <DialogTitle className="flex items-center gap-2 font-display text-lg">
              <Users2 className="size-5 text-primary" />
              Bulk Edit Reporting Manager
            </DialogTitle>
            <DialogDescription>
              Assign a new Reporting Manager to the {selectedUserIds.length} selected employee{selectedUserIds.length > 1 ? "s" : ""}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBulkSubmit}>
            <div className="space-y-4 p-6">
              <div className="space-y-1.5">
                <Label className={fieldLabel}>New Reporting Manager</Label>
                <Select
                  value={bulkManagerId}
                  onValueChange={setBulkManagerId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No Manager / Bench" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MANAGER_NONE}>
                      No Manager / Bench
                    </SelectItem>
                    {users
                      .filter((u) => !selectedUserIds.includes(u.id))
                      .map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.displayName} ({u.employeeCode})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              {bulkErrorMsg && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {bulkErrorMsg}
                </div>
              )}
              {bulkSuccessMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
                  <CheckCircle2 className="size-3.5" />
                  {bulkSuccessMsg}
                </div>
              )}
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl border-t border-border p-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsBulkModalOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Status Confirmation Popup Dialog */}
      <Dialog
        open={confirmModal.isOpen}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmModal((prev) => ({ ...prev, isOpen: false, error: undefined }));
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex size-10 items-center justify-center rounded-full ring-1",
                  confirmModal.isDeactivating
                    ? "bg-destructive/10 text-destructive ring-destructive/20"
                    : "bg-success/10 text-success ring-success/20"
                )}
              >
                {confirmModal.isDeactivating ? (
                  <AlertTriangle className="size-5" />
                ) : (
                  <UserCheck className="size-5" />
                )}
              </div>
              <div>
                <DialogTitle className="font-display text-base font-semibold">
                  {confirmModal.isDeactivating
                    ? "Deactivate Employee"
                    : "Reactivate Employee"}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
                  {confirmModal.user?.displayName} ({confirmModal.user?.employeeCode})
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-2 text-sm text-foreground">
            {confirmModal.isDeactivating ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Are you sure you want to deactivate <strong className="text-foreground">{confirmModal.user?.displayName}</strong>?
                This will set their status to <Badge variant="outline" className="border-destructive/30 bg-destructive/10 text-destructive font-mono text-[10px] px-1 py-0">TERMINATED</Badge> and record an exit date.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Are you sure you want to reactivate <strong className="text-foreground">{confirmModal.user?.displayName}</strong>?
                This will set their status to <Badge variant="outline" className="border-success/30 bg-success/10 text-success font-mono text-[10px] px-1 py-0">ACTIVE</Badge> and restore portal access.
              </p>
            )}

            {confirmModal.error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {confirmModal.error}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant={confirmModal.isDeactivating ? "destructive" : "default"}
              className={cn(!confirmModal.isDeactivating && "bg-success hover:bg-success/90 text-white")}
              onClick={handleExecuteStatusChange}
              disabled={isPending}
            >
              {isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {confirmModal.isDeactivating ? "Confirm Deactivation" : "Confirm Reactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
