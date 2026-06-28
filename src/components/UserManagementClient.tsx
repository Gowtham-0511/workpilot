"use client";

import React, { useState, useTransition } from "react";
import { upsertUser, importEmployees, bulkUpdateReportingManagers } from "../actions/admin";
import {
  Search,
  Edit2,
  UserPlus,
  Loader2,
  UserCheck,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  ShieldCheck,
  Users2,
} from "lucide-react";

import { cn } from "@/lib/utils";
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
    isActive: true,
    countryId: countries[0]?.id || "",
    departmentId: departments[0]?.id || "",
    designationId: designations[0]?.id || "",
    roleIds: [] as string[],
    managerId: "",
  });

  // Filtered Users
  const filteredUsers = users.filter((user) => {
    const fullName =
      `${user.firstName} ${user.lastName} ${user.displayName}`.toLowerCase();
    const matchesSearch =
      fullName.includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" || user.status === statusFilter;
    const matchesDept = deptFilter === "ALL" || user.departmentId === deptFilter;

    return matchesSearch && matchesStatus && matchesDept;
  });

  // The employee currently open in the edit dialog (edit mode = roles only).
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
      isActive: true,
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
      joiningDate: new Date(user.joiningDate).toISOString().split("T")[0],
      isActive: user.isActive,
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

  const handleImportSubmit = () => {
    if (!csvFileContent) {
      alert("Please upload a CSV file first.");
      return;
    }

    const lines = csvFileContent
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length <= 1) {
      alert("CSV contains no rows.");
      return;
    }

    // Simple parser
    const headers = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
    const parsedData = lines.slice(1).map((line) => {
      const values = line.split(",").map((v) => v.replace(/"/g, "").trim());
      const rowObj: any = {};
      headers.forEach((header, index) => {
        rowObj[header] = values[index];
      });
      return {
        employeeCode: rowObj["Employee Code"] || rowObj["employeeCode"] || "",
        firstName: rowObj["First Name"] || rowObj["firstName"] || "",
        lastName: rowObj["Last Name"] || rowObj["lastName"] || "",
        displayName: rowObj["Display Name"] || rowObj["displayName"] || "",
        email: rowObj["Email"] || rowObj["email"] || "",
        phone: rowObj["Phone"] || rowObj["phone"] || "",
        employmentType:
          rowObj["Employment Type"] || rowObj["employmentType"] || "FULL_TIME",
        status: rowObj["Status"] || rowObj["status"] || "ACTIVE",
        joiningDate:
          rowObj["Joining Date"] ||
          rowObj["joiningDate"] ||
          new Date().toISOString().split("T")[0],
        countryCode: rowObj["Country Code"] || rowObj["countryCode"] || "",
        departmentCode:
          rowObj["Department Code"] || rowObj["departmentCode"] || "",
        designationName:
          rowObj["Designation Name"] || rowObj["designationName"] || "",
      };
    });

    startTransition(async () => {
      const res = await importEmployees(parsedData);
      if (res.success) {
        setImportReport(res);
      } else {
        alert(res.error || "Failed to process import file.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Controls: Search, Filters & Action Buttons */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search Input */}
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search code, name or email…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 pl-9"
            />
          </div>

          {/* Department Filter */}
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger size="sm" className="h-9 min-w-[10rem]">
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

          {/* Status Filter */}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger size="sm" className="h-9 min-w-[9rem]">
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
        </div>

        <div className="flex items-center gap-2 self-end lg:self-center">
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
              <Upload /> Import
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={exportToCSV}
            title="Export list to CSV"
          >
            <Download /> Export
          </Button>
          {!isFinanceView && (
            <Button size="sm" onClick={openAddModal}>
              <UserPlus /> Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* Result count */}
      <p className="px-1 font-clock text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">
        {filteredUsers.length}{" "}
        {filteredUsers.length === 1 ? "employee" : "employees"}
      </p>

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
                        filteredUsers.length > 0 &&
                        filteredUsers.every((u) => selectedUserIds.includes(u.id))
                      }
                      onCheckedChange={toggleSelectAllUsers}
                    />
                  </TableHead>
                )}
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Employee
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Contact
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Department &amp; Role
                </TableHead>
                <TableHead className="font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="text-right font-clock text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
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
                filteredUsers.map((user) => {
                  const rolesText = user.userRoles
                    ?.map((ur: any) => ur.role?.name)
                    .join(", ");
                  const meta = statusMeta(user.status);
                  return (
                    <TableRow key={user.id} className="border-border">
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
                        <Badge
                          variant="outline"
                          className={cn("gap-1.5", meta.badge)}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              meta.dot
                            )}
                          />
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(user)}
                          >
                            <Edit2 /> {isFinanceView ? "Edit Manager" : hideRoles ? "Edit Profile" : "Edit Roles"}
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
              {editUserId ? (isFinanceView ? "Edit reporting manager" : hideRoles ? "Edit employee profile" : "Edit portal roles") : "Create employee profile"}
            </DialogTitle>
            <DialogDescription>
              {editUserId
                ? (isFinanceView ? "Change the reporting line for this employee." : hideRoles ? "Update designating info and reporting managers." : "Update which portal roles this employee can access.")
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
                isFinanceView ? (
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
                ) : (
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
                        placeholder="employee@workpilot.com"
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
                          setFormData((prev) => ({ ...prev, employmentType: v }))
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
                      <Label className={fieldLabel}>Joining Date</Label>
                      <Input
                        type="date"
                        value={formData.joiningDate}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            joiningDate: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                )
              )}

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
              <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                <span className="mb-1 block font-medium text-foreground">
                  CSV headers must match exactly:
                </span>
                <code className="block select-all overflow-x-auto rounded bg-background p-2 font-clock text-[10px] text-primary">
                  Employee Code,First Name,Last Name,Display Name,Email,Phone,Employment
                  Type,Status,Joining Date,Country Code,Department
                  Code,Designation Name
                </code>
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
                        className="flex justify-between border-b border-border/60 pb-1"
                      >
                        <span className="text-foreground">
                          {err.employeeCode}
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
    </div>
  );
}
