"use client";

import React, { useState } from "react";
import { type FinanceProjectRow } from "../actions/finance-project-allocations";
import { type FinanceEmployeeAllocations } from "../actions/finance-allocations";
import FinanceProjectAllocationsClient from "./FinanceProjectAllocationsClient";
import FinanceAllocationsClient from "./FinanceAllocationsClient";

type Tab = "project" | "employee";

interface User {
  id: string;
  displayName: string;
}

interface ProjectRole {
  id: string;
  name: string;
}

interface Props {
  initialProjects: FinanceProjectRow[];
  initialEmployees: FinanceEmployeeAllocations[];
  users: User[];
  projectRoles: ProjectRole[];
}

export default function FinanceAllocationsTabs({
  initialProjects,
  initialEmployees,
  users,
  projectRoles,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("project");

  return (
    <div className="space-y-6">
      {/* Pill tabs */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
        <button
          onClick={() => setActiveTab("project")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === "project"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          By Project
        </button>
        <button
          onClick={() => setActiveTab("employee")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === "employee"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          By Employee
        </button>
      </div>

      {/* Tab panels */}
      {activeTab === "project" ? (
        <FinanceProjectAllocationsClient
          initialProjects={initialProjects}
          users={users}
          projectRoles={projectRoles}
        />
      ) : (
        <FinanceAllocationsClient initialEmployees={initialEmployees} />
      )}
    </div>
  );
}
