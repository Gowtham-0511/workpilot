"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  GitBranch,
  History,
  LayoutGrid,
  PlayCircle,
  Plus,
  Power,
  Search,
  Sparkles,
  Table as TableIcon,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  approvalLevelLabels,
  approverLabels,
  approverShortLabels,
  usesCustomApprovers,
  workflowSchema,
  workflowTemplates,
  type CountryRules,
  type EnrichedWorkflowRecord,
  type WorkflowInput,
  type WorkflowTelemetryMetrics,
} from "@/lib/workflows/rules";
import type { SimulationDirectory } from "@/lib/workflows/simulationData";
import { WorkflowEditorDialog } from "./workflows/editor/WorkflowEditorDialog";
import { RouteSimulatorDialog } from "./workflows/simulator/RouteSimulatorDialog";
import type { SimulatorDraft } from "./workflows/simulator/useRouteSimulation";
import {
  publishApprovalWorkflow,
  toggleApprovalWorkflow,
  duplicateApprovalWorkflow,
} from "@/actions/workflows";

interface CountryOption {
  id?: string;
  code: string;
  name: string;
  currency?: string;
}

interface ApprovalWorkflowsClientProps {
  workflows: EnrichedWorkflowRecord[];
  countries: CountryOption[];
  simulation: SimulationDirectory;
  metrics?: WorkflowTelemetryMetrics;
  approvers: { id: string; displayName: string; email: string }[];
}

/** RFC 4180 CSV cell formatter with formula injection defense */
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function ApprovalWorkflowsClient({
  workflows,
  countries,
  simulation,
  approvers,
}: ApprovalWorkflowsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Search, Filter & View State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [approverFilter, setApproverFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<
    "name" | "version" | "projects" | "updated"
  >("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [showTemplatesShelf, setShowTemplatesShelf] = useState(false);
  const [expandedRuleCards, setExpandedRuleCards] = useState<Set<string>>(
    () => new Set()
  );

  // Notifications
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modals
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] =
    useState<EnrichedWorkflowRecord | null>(null);
  const [editorSession, setEditorSession] = useState(0);
  const [simulator, setSimulator] = useState<{
    draft: SimulatorDraft | null;
    workflowId: string | null;
    returnToEditor: boolean;
  } | null>(null);
  const [historyWorkflow, setHistoryWorkflow] =
    useState<EnrichedWorkflowRecord | null>(null);
  const [statusConfirmWorkflow, setStatusConfirmWorkflow] =
    useState<EnrichedWorkflowRecord | null>(null);
  const [statusError, setStatusError] = useState("");

  // Fast country lookup map
  const countryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of countries) {
      map.set(c.code.toUpperCase(), c.name);
    }
    return map;
  }, [countries]);

  // Form State for Workflow Editor (React Hook Form + Zod)
  const form = useForm<WorkflowInput>({
    resolver: zodResolver(workflowSchema),
    defaultValues: {
      name: "",
      description: "",
      rules: [{ countryCode: "*", approver: "PROJECT_MANAGER" }],
      expectedVersion: 0,
    },
  });

  const { handleSubmit: submitForm, reset } = form;

  const levelLabel = (level: string) =>
    approvalLevelLabels[level as keyof typeof approvalLevelLabels] ??
    approvers.find((user) => `user:${user.id}` === level)?.displayName ??
    "Unavailable user";

  const ruleLabel = (rule: CountryRules[number]) => {
    const base = usesCustomApprovers(rule.approver) && rule.levels?.length
      ? rule.levels.map(levelLabel).join(rule.approver === "SEQUENTIAL" ? " → " : " + ")
      : approverShortLabels[rule.approver];
    const custom = Object.keys(rule.roleRoutes ?? {}).length;
    return custom ? `${base} (+${custom} role route${custom === 1 ? "" : "s"})` : base;
  };

  const toggleExpandRules = (workflowId: string) => {
    setExpandedRuleCards((prev) => {
      const next = new Set(prev);
      if (next.has(workflowId)) {
        next.delete(workflowId);
      } else {
        next.add(workflowId);
      }
      return next;
    });
  };

  // Open editor for Create, Template, or Edit/New Version
  const openEditor = (
    target?: EnrichedWorkflowRecord,
    templateIndex?: number
  ) => {
    setErrorMsg("");
    setSuccessMsg("");
    if (target) {
      setEditingWorkflow(target);
      reset({
        id: target.id,
        name: target.name,
        description: target.description,
        rules: target.rules,
        expectedVersion: target.version,
      });
    } else if (
      templateIndex !== undefined &&
      workflowTemplates[templateIndex]
    ) {
      setEditingWorkflow(null);
      const tmpl = workflowTemplates[templateIndex];
      let tmplName = tmpl.name;
      if (
        workflows.some((w) => w.name.toLowerCase() === tmplName.toLowerCase())
      ) {
        tmplName = `${tmpl.name} (Custom)`;
      }
      reset({
        name: tmplName,
        description: tmpl.description,
        rules: tmpl.rules,
        expectedVersion: 0,
      });
    } else {
      setEditingWorkflow(null);
      reset({
        name: "",
        description: "",
        rules: [
          { countryCode: "IN", approver: "EITHER_MANAGER" },
          { countryCode: "*", approver: "PROJECT_MANAGER" },
        ],
        expectedVersion: 0,
      });
    }
    setEditorSession((session) => session + 1);
    setIsEditorOpen(true);
  };

  // Form submit handler
  const onSaveWorkflow = submitForm((data) => {
    setErrorMsg("");
    setSuccessMsg("");
    startTransition(async () => {
      const result = await publishApprovalWorkflow(data);
      if (!result.success) {
        setErrorMsg(result.error);
        return;
      }
      setIsEditorOpen(false);
      setSuccessMsg(
        editingWorkflow
          ? `Version ${editingWorkflow.version + 1} published for "${data.name}". Future timesheets will use this version.`
          : `Approval workflow "${data.name}" published.`
      );
      router.refresh();
    });
  });

  // Action: Toggle Active Status (with confirmation)
  const handleToggleStatus = (workflow: EnrichedWorkflowRecord) => {
    setStatusError("");
    setStatusConfirmWorkflow(workflow);
  };

  const confirmToggleStatus = () => {
    if (!statusConfirmWorkflow) return;
    setStatusError("");
    startTransition(async () => {
      const result = await toggleApprovalWorkflow(
        statusConfirmWorkflow.id,
        !statusConfirmWorkflow.isActive
      );
      if (!result.success) {
        setStatusError(result.error);
        return;
      }
      const updatedName = statusConfirmWorkflow.name;
      const willBeActive = !statusConfirmWorkflow.isActive;
      setStatusConfirmWorkflow(null);
      setSuccessMsg(
        `Workflow "${updatedName}" ${willBeActive ? "activated" : "deactivated"}.`
      );
      router.refresh();
    });
  };

  // Action: Duplicate Workflow
  const handleDuplicate = (workflow: EnrichedWorkflowRecord) => {
    setErrorMsg("");
    setSuccessMsg("");
    startTransition(async () => {
      const result = await duplicateApprovalWorkflow(workflow.id);
      if (!result.success) {
        setErrorMsg(result.error);
        return;
      }
      setSuccessMsg(`Duplicated "${workflow.name}".`);
      router.refresh();
    });
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Route Simulator
  // ──────────────────────────────────────────────────────────────────────────
  const openSimulator = (workflow?: EnrichedWorkflowRecord) => {
    setSimulator({ draft: null, workflowId: workflow?.id ?? null, returnToEditor: false });
  };

  /** Tests the editor's unsaved rules; closing the simulator returns to the editor. */
  const testDraft = () => {
    const values = form.getValues();
    setIsEditorOpen(false);
    setSimulator({ draft: { name: values.name, rules: values.rules }, workflowId: null, returnToEditor: true });
  };

  const closeSimulator = () => {
    if (simulator?.returnToEditor) setIsEditorOpen(true);
    setSimulator(null);
  };

  const editFromSimulator = (workflowId: string | null) => {
    if (workflowId === null) {
      closeSimulator();
      return;
    }
    const target = workflows.find((workflow) => workflow.id === workflowId);
    setSimulator(null);
    if (target) openEditor(target);
  };

  // ──────────────────────────────────────────────────────────────────────────
  //  Filter & Sort Logic
  // ──────────────────────────────────────────────────────────────────────────
  const activeCount = useMemo(
    () => workflows.filter((w) => w.isActive).length,
    [workflows]
  );
  const inactiveCount = workflows.length - activeCount;

  const filteredWorkflows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return workflows
      .filter((wf) => {
        if (q) {
          const matchName = wf.name.toLowerCase().includes(q);
          const matchDesc = wf.description?.toLowerCase().includes(q) ?? false;
          const matchRules = wf.rules.some((r) => {
            const countryName = countryNameMap.get(r.countryCode) || "";
            return (
              r.countryCode.toLowerCase().includes(q) ||
              countryName.toLowerCase().includes(q) ||
              approverLabels[r.approver].toLowerCase().includes(q)
            );
          });
          const matchProject = wf.activeProjectsPreview.some(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.projectCode.toLowerCase().includes(q)
          );
          if (!matchName && !matchDesc && !matchRules && !matchProject) {
            return false;
          }
        }

        if (statusFilter === "ACTIVE" && !wf.isActive) return false;
        if (statusFilter === "INACTIVE" && wf.isActive) return false;

        if (approverFilter !== "ALL") {
          const hasApprover = wf.rules.some(
            (r) => r.approver === approverFilter
          );
          if (!hasApprover) return false;
        }

        return true;
      })
      .sort((a, b) => {
        let valA: string | number = "";
        let valB: string | number = "";

        switch (sortBy) {
          case "name":
            valA = a.name.toLowerCase();
            valB = b.name.toLowerCase();
            break;
          case "version":
            valA = a.version;
            valB = b.version;
            break;
          case "projects":
            valA = a.projectCount;
            valB = b.projectCount;
            break;
          case "updated":
            valA = new Date(a.updatedAt).getTime();
            valB = new Date(b.updatedAt).getTime();
            break;
        }

        if (valA < valB) return sortDirection === "asc" ? -1 : 1;
        if (valA > valB) return sortDirection === "asc" ? 1 : -1;
        return 0;
      });
  }, [
    workflows,
    searchTerm,
    statusFilter,
    approverFilter,
    sortBy,
    sortDirection,
    countryNameMap,
  ]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    approverFilter !== "ALL";

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setApproverFilter("ALL");
  };

  // Export to CSV (RFC 4180 compliant)
  const exportCsv = () => {
    const headers = [
      "Workflow Name",
      "Status",
      "Version",
      "Bound Active Projects",
      "Bound Active Allocations",
      "Country Rules Count",
      "Rules Summary",
      "Created At",
      "Last Updated",
    ];

    const rows = filteredWorkflows.map((wf) => {
      const rulesSummary = wf.rules
        .map((r) => {
          const cName =
            r.countryCode === "*"
              ? "All Other Countries"
              : countryNameMap.get(r.countryCode) || r.countryCode;
          return `${cName}: ${ruleLabel(r)}`;
        })
        .join(" | ");

      return [
        csvCell(wf.name),
        csvCell(wf.isActive ? "ACTIVE" : "INACTIVE"),
        csvCell(wf.version),
        csvCell(wf.projectCount),
        csvCell(wf.allocationCount),
        csvCell(wf.rules.length),
        csvCell(rulesSummary),
        csvCell(wf.createdAt),
        csvCell(wf.updatedAt),
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `workpilot_approval_workflows_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderRuleValue = (rule: CountryRules[number]) => {
    const customRoutes = Object.keys(rule.roleRoutes ?? {}).length;
    const routesBadge = customRoutes > 0 && (
      <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-xs font-medium text-violet-700 dark:text-violet-300">
        +{customRoutes} role route{customRoutes === 1 ? "" : "s"}
      </span>
    );
    if (usesCustomApprovers(rule.approver) && rule.levels?.length) {
      const ordered = rule.approver === "SEQUENTIAL";
      return (
        <span className="inline-flex flex-wrap items-center justify-end gap-1 text-xs font-medium text-foreground">
          {!ordered && <span className="text-muted-foreground">All of:</span>}
          {rule.levels.map((level, i) => (
            <React.Fragment key={`${level}-${i}`}>
              {i > 0 && ordered && (
                <ChevronRight className="size-3 shrink-0 text-muted-foreground" strokeWidth={2} />
              )}
              <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
                {levelLabel(level)}
              </span>
            </React.Fragment>
          ))}
          {routesBadge}
        </span>
      );
    }

    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-1 text-xs font-medium text-foreground">
        {approverShortLabels[rule.approver]}
        {routesBadge}
      </span>
    );
  };

  return (
        <span className="inline-flex flex-wrap items-center justify-end gap-1 text-xs font-medium text-foreground">
          {rule.levels.map((level, i) => (
            <React.Fragment key={`${level}-${i}`}>
              {i > 0 && (
                <ChevronRight
                  className="size-3 shrink-0 text-muted-foreground"
                  strokeWidth={2}
                />
              )}
              <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
                {levelLabel(level)}
              </span>
            </React.Fragment>
          ))}
        </span>
      );
    }

    return (
      <span className="text-xs font-medium text-foreground">
        {approverShortLabels[rule.approver]}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* ─── Feedback Alerts ─── */}
      {successMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              strokeWidth={2}
            />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg("")}
            className="rounded-md p-1 text-emerald-800 transition-colors hover:bg-emerald-500/15 dark:text-emerald-300"
            aria-label="Dismiss status message"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" strokeWidth={2} />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            className="rounded-md p-1 text-destructive transition-colors hover:bg-destructive/15"
            aria-label="Dismiss error message"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* ─── Command & Filter Toolbar ─── */}
      <div className="space-y-3">
        {/* Primary Actions Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="lg"
              onClick={() => openEditor()}
              className="gap-1.5"
            >
              <Plus className="size-4" strokeWidth={2} />
              <span>Create workflow</span>
            </Button>

            <Button
              variant="outline"
              size="lg"
              onClick={() => openSimulator()}
              disabled={workflows.length === 0}
              className="gap-1.5"
            >
              <PlayCircle className="size-4 text-primary" strokeWidth={1.75} />
              <span>Route simulator</span>
            </Button>

            <Button
              variant={showTemplatesShelf ? "secondary" : "ghost"}
              size="lg"
              onClick={() => setShowTemplatesShelf((prev) => !prev)}
              aria-expanded={showTemplatesShelf}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Sparkles className="size-3.5 text-primary" strokeWidth={1.75} />
              <span>Templates</span>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                {workflowTemplates.length}
              </span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={exportCsv}
              disabled={filteredWorkflows.length === 0}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Download className="size-3.5" strokeWidth={1.75} />
              <span>Export CSV</span>
            </Button>

            {/* View Switcher */}
            <div
              role="group"
              aria-label="Workspace layout"
              className="inline-flex h-9 items-center rounded-lg border border-border bg-muted/50 p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${viewMode === "cards"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                <LayoutGrid className="size-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Matrix</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${viewMode === "table"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                <TableIcon className="size-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Starter Templates Shelf (Flat Hairline Grid) */}
        {showTemplatesShelf && (
          <section
            aria-label="Starter workflow templates"
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/30 px-5 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Starter templates
                </h2>
                <p className="text-xs text-muted-foreground">
                  Pre-populate the workflow editor with a standard country
                  routing pattern.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTemplatesShelf(false)}
              >
                Hide
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-2 xl:grid-cols-3">
              {workflowTemplates.map((template, idx) => (
                <div
                  key={template.name}
                  className="flex flex-col justify-between gap-4 bg-card p-5 transition-colors hover:bg-muted/20"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-foreground">
                        {template.name}
                      </h3>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                        {template.rules.length}{" "}
                        {template.rules.length === 1 ? "rule" : "rules"}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {template.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {template.rules.map((r) => (
                        <span
                          key={r.countryCode}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground"
                        >
                          <span className="font-semibold text-primary">
                            {r.countryCode}
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <span>{ruleLabel(r)}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditor(undefined, idx)}
                      className="gap-1.5"
                    >
                      <span>Use template</span>
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Hairline Filter Strip */}
        <div className="flex flex-col gap-3 border-y border-border py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            {/* Search Input */}
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, country, approver, or project…"
                aria-label="Search approval workflows"
                className="h-9 w-full rounded-lg border border-input bg-card pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Segmented Status Filter */}
            <div
              role="group"
              aria-label="Filter by workflow status"
              className="inline-flex h-9 items-center rounded-lg border border-border bg-muted/50 p-0.5 text-xs"
            >
              {(
                [
                  { id: "ALL", label: "All", count: workflows.length },
                  { id: "ACTIVE", label: "Active", count: activeCount },
                  { id: "INACTIVE", label: "Inactive", count: inactiveCount },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  aria-pressed={statusFilter === tab.id}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 font-medium transition-colors ${statusFilter === tab.id
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={approverFilter}
              onChange={(e) => setApproverFilter(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label="Filter by approver model"
            >
              <option value="ALL">All approver models</option>
              {approverChoices.map((choice) => (
                <option key={choice} value={choice}>
                  {approverLabels[choice]}
                </option>
              ))}
            </select>

            <select
              value={`${sortBy}-${sortDirection}`}
              onChange={(e) => {
                const [f, d] = e.target.value.split("-") as [
                  "name" | "version" | "projects" | "updated",
                  "asc" | "desc",
                ];
                setSortBy(f);
                setSortDirection(d);
              }}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label="Sort workflows"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="name-desc">Sort: Name (Z–A)</option>
              <option value="version-desc">Sort: Highest version</option>
              <option value="version-asc">Sort: Lowest version</option>
              <option value="projects-desc">Sort: Most projects bound</option>
              <option value="projects-asc">Sort: Least projects bound</option>
              <option value="updated-desc">Sort: Recently updated</option>
            </select>
          </div>
        </div>

        {/* Result Count Line */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="tabular-nums">
            Showing{" "}
            <strong className="font-mono font-semibold text-foreground">
              {filteredWorkflows.length}
            </strong>{" "}
            of {workflows.length} workflow{workflows.length === 1 ? "" : "s"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-primary transition-colors hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* ─── Empty State ─── */}
      {filteredWorkflows.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <GitBranch className="size-5" strokeWidth={1.75} />
          </div>
          <h3 className="mt-4 text-base font-semibold text-foreground">
            {hasActiveFilters
              ? "No workflows match your filters"
              : "No approval workflows configured"}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {hasActiveFilters
              ? "Broaden your search query or clear the active status and approver filters."
              : "Create your first country-based approval policy or start from a vetted template."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {hasActiveFilters ? (
              <Button variant="outline" size="lg" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : (
              <>
                <Button size="lg" onClick={() => openEditor()} className="gap-1.5">
                  <Plus className="size-4" />
                  <span>Create workflow</span>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setShowTemplatesShelf(true)}
                >
                  Browse templates
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─── View Mode: 2-Column Architectural Matrix Cards (Zero Nested Cards) ─── */}
      {viewMode === "cards" && filteredWorkflows.length > 0 && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {filteredWorkflows.map((wf) => {
            const fallbackRule = wf.rules.find((r) => r.countryCode === "*");
            const specificRules = wf.rules.filter((r) => r.countryCode !== "*");
            const isExpanded = expandedRuleCards.has(wf.id);
            const visibleSpecific = isExpanded
              ? specificRules
              : specificRules.slice(0, 4);
            const hiddenCount = specificRules.length - visibleSpecific.length;

            return (
              <article
                key={wf.id}
                className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-card transition-colors duration-150 ${wf.isActive
                  ? "border-border hover:border-foreground/20"
                  : "border-border/70 bg-muted/20"
                  }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold tracking-tight text-foreground">
                          {wf.name}
                        </h3>
                        <span className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-foreground">
                          v{wf.version}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${wf.isActive
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                            }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${wf.isActive
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/50"
                              }`}
                          />
                          {wf.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {wf.description || "No policy summary provided."}
                      </p>
                    </div>

                    {/* Secondary Utility Actions */}
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openSimulator(wf)}
                        title="Simulate route"
                        aria-label={`Simulate route for ${wf.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <PlayCircle className="size-4" strokeWidth={1.75} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setHistoryWorkflow(wf)}
                        title="Version history"
                        aria-label={`View version history for ${wf.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <History className="size-4" strokeWidth={1.75} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDuplicate(wf)}
                        disabled={isPending}
                        title="Duplicate workflow"
                        aria-label={`Duplicate ${wf.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Copy className="size-4" strokeWidth={1.75} />
                      </Button>
                    </div>
                  </div>

                  {/* Flat Hairline-Divided Country Routing Matrix */}
                  <div className="border-t border-border">
                    <div className="flex items-center justify-between bg-muted/30 px-5 py-2 text-xs font-medium text-muted-foreground">
                      <span>Country routing matrix</span>
                      <span className="font-mono tabular-nums">
                        {wf.rules.length}{" "}
                        {wf.rules.length === 1 ? "rule" : "rules"}
                      </span>
                    </div>

                    <div className="divide-y divide-border/70">
                      {visibleSpecific.map((rule) => {
                        const countryName =
                          countryNameMap.get(rule.countryCode) ||
                          rule.countryCode;
                        return (
                          <div
                            key={rule.countryCode}
                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-2.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-7 shrink-0 font-mono text-xs font-semibold text-primary">
                                {rule.countryCode}
                              </span>
                              <span className="truncate font-medium text-foreground">
                                {countryName}
                              </span>
                            </div>
                            <div className="ml-auto text-right">
                              {renderRuleValue(rule)}
                            </div>
                          </div>
                        );
                      })}

                      {specificRules.length > 4 && (
                        <div className="px-5 py-2">
                          <button
                            type="button"
                            onClick={() => toggleExpandRules(wf.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="size-3.5" />
                                <span>Show fewer countries</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="size-3.5" />
                                <span>
                                  Show {hiddenCount} more{" "}
                                  {hiddenCount === 1 ? "country" : "countries"}
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {fallbackRule && (
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-primary/[0.035] px-5 py-2.5 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="w-7 shrink-0 font-mono text-xs font-semibold text-primary">
                              *
                            </span>
                            <span className="font-medium text-foreground">
                              All other countries
                            </span>
                            <span className="text-xs text-muted-foreground">
                              Fallback
                            </span>
                          </div>
                          <div className="ml-auto text-right">
                            {renderRuleValue(fallbackRule)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Footer: Operational Footprint + Primary Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      <strong className="font-semibold text-foreground">
                        {wf.projectCount}
                      </strong>{" "}
                      {wf.projectCount === 1 ? "project" : "projects"}
                    </span>
                    <span aria-hidden="true" className="text-border">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      <strong className="font-semibold text-foreground">
                        {wf.allocationCount}
                      </strong>{" "}
                      {wf.allocationCount === 1 ? "allocation" : "allocations"}
                    </span>
                    {wf.activeProjectsPreview.length > 0 && (
                      <>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span
                          className="max-w-[140px] truncate font-mono text-xs"
                          title={wf.activeProjectsPreview
                            .map((p) => `${p.projectCode} — ${p.name}`)
                            .join(", ")}
                        >
                          {wf.activeProjectsPreview[0].projectCode}
                          {wf.activeProjectsPreview.length > 1
                            ? ` +${wf.activeProjectsPreview.length - 1}`
                            : ""}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditor(wf)}
                      disabled={!wf.isActive || isPending}
                      className="h-8 gap-1.5 px-3 text-xs"
                    >
                      <Edit3 className="size-3.5" strokeWidth={1.75} />
                      <span>Edit / New version</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleStatus(wf)}
                      disabled={isPending}
                      className={`h-8 gap-1.5 px-2.5 text-xs ${wf.isActive
                        ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                        : "text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-800 dark:text-emerald-400"
                        }`}
                    >
                      <Power className="size-3.5" strokeWidth={1.75} />
                      <span>{wf.isActive ? "Deactivate" : "Activate"}</span>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ─── View Mode: High-Density Ledger Table ─── */}
      {viewMode === "table" && filteredWorkflows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3">
                    Workflow
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Version
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Country rules
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Projects
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Allocations
                  </th>
                  <th scope="col" className="px-5 py-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredWorkflows.map((wf) => {
                  const fallback = wf.rules.find((r) => r.countryCode === "*");
                  const specific = wf.rules.filter(
                    (r) => r.countryCode !== "*"
                  );

                  return (
                    <tr
                      key={wf.id}
                      className="transition-colors hover:bg-muted/25"
                    >
                      <td className="px-5 py-3.5 align-top">
                        <div className="font-medium text-foreground">
                          {wf.name}
                        </div>
                        <div className="mt-0.5 line-clamp-1 max-w-xs text-xs text-muted-foreground">
                          {wf.description || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${wf.isActive
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                            }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${wf.isActive
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/50"
                              }`}
                          />
                          {wf.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold tabular-nums text-foreground">
                        v{wf.version}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex max-w-md flex-wrap items-center gap-1.5">
                          {specific.map((r) => (
                            <span
                              key={r.countryCode}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground"
                              title={`${countryNameMap.get(r.countryCode) || r.countryCode}: ${ruleLabel(r)}`}
                            >
                              <strong className="font-semibold text-primary">
                                {r.countryCode}
                              </strong>
                              <span>{ruleLabel(r)}</span>
                            </span>
                          ))}
                          {fallback && (
                            <span
                              className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/[0.06] px-2 py-0.5 font-mono text-xs text-primary"
                              title={`Fallback (*): ${ruleLabel(fallback)}`}
                            >
                              <strong className="font-semibold">*</strong>
                              <span>{ruleLabel(fallback)}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right align-top font-mono text-xs font-medium tabular-nums text-foreground">
                        {wf.projectCount}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top font-mono text-xs font-medium tabular-nums text-foreground">
                        {wf.allocationCount}
                      </td>
                      <td className="px-5 py-3.5 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openSimulator(wf)}
                            title="Simulate route"
                            aria-label={`Simulate route for ${wf.name}`}
                          >
                            <PlayCircle className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setHistoryWorkflow(wf)}
                            title="Version history"
                            aria-label={`View version history for ${wf.name}`}
                          >
                            <History className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDuplicate(wf)}
                            disabled={isPending}
                            title="Duplicate"
                            aria-label={`Duplicate ${wf.name}`}
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditor(wf)}
                            disabled={!wf.isActive || isPending}
                            className="h-7 gap-1 px-2.5 text-xs"
                          >
                            <Edit3 className="size-3.5" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleToggleStatus(wf)}
                            disabled={isPending}
                            className={
                              wf.isActive
                                ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                                : "text-emerald-600 hover:bg-emerald-500/10"
                            }
                            title={wf.isActive ? "Deactivate" : "Activate"}
                            aria-label={`${wf.isActive ? "Deactivate" : "Activate"} ${wf.name}`}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Visual Workflow Editor (node canvas) ─── */}
      <WorkflowEditorDialog
        key={editorSession}
        open={isEditorOpen}
        onOpenChange={setIsEditorOpen}
        form={form}
        editingWorkflow={editingWorkflow}
        isPending={isPending}
        errorMsg={isEditorOpen ? errorMsg : ""}
        onSubmit={onSaveWorkflow}
        countries={countries}
        approvers={approvers}
        onTest={testDraft}
      />

      {/* ─── Approval Route Simulator ─── */}
      {simulator && (
        <RouteSimulatorDialog
          onClose={closeSimulator}
          workflows={workflows}
          countries={countries}
          simulation={simulation}
          namedApprovers={approvers}
          draft={simulator.draft}
          initialWorkflowId={simulator.workflowId}
          onEditWorkflow={editFromSimulator}
        />
      )}

      {/* ─── Published Version History & Audit Modal ─── */}
      <Dialog
        open={Boolean(historyWorkflow)}
        onOpenChange={(open) => !open && setHistoryWorkflow(null)}
      >
        <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="shrink-0 space-y-1 border-b border-border px-6 py-4 pr-12 text-left">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              Version history · {historyWorkflow?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Immutable policy snapshots recorded for timesheet compliance
              auditing.
            </DialogDescription>
          </DialogHeader>

          <div className="wp-scroll min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {historyWorkflow && (
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {historyWorkflow.allVersions.map((v, idx) => (
                  <div key={v.id} className="space-y-2.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={idx === 0 ? "default" : "outline"}
                          className="font-mono text-xs tabular-nums"
                        >
                          v{v.version}
                          {idx === 0 ? " · Current" : ""}
                        </Badge>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {new Date(v.createdAt).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {v.rules.length}{" "}
                        {v.rules.length === 1 ? "rule" : "rules"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {v.rules.map((r) => (
                        <span
                          key={r.countryCode}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground"
                        >
                          <strong className="font-semibold text-primary">
                            {r.countryCode}
                          </strong>
                          <span className="text-muted-foreground">→</span>
                          <span>{ruleLabel(r)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 justify-end border-t border-border bg-muted/30 px-6 py-3.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setHistoryWorkflow(null)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Status Toggle Confirmation Dialog ─── */}
      <Dialog
        open={Boolean(statusConfirmWorkflow)}
        onOpenChange={(open) =>
          !open && !isPending && setStatusConfirmWorkflow(null)
        }
      >
        <DialogContent className="flex w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="space-y-1 border-b border-border px-6 py-4 pr-12 text-left">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              {statusConfirmWorkflow?.isActive
                ? "Deactivate approval workflow"
                : "Activate approval workflow"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {statusConfirmWorkflow?.name}
            </DialogDescription>
          </DialogHeader>

          {statusConfirmWorkflow && (
            <div className="space-y-3 px-6 py-5 text-sm">
              {statusConfirmWorkflow.isActive &&
                statusConfirmWorkflow.projectCount > 0 && (
                  <div className="space-y-1 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="size-4 shrink-0" />
                      <span>
                        Assigned to {statusConfirmWorkflow.projectCount} active{" "}
                        {statusConfirmWorkflow.projectCount === 1
                          ? "project"
                          : "projects"}
                      </span>
                    </p>
                    <p className="leading-relaxed">
                      Reassign bound projects before deactivating to prevent
                      timesheet submission issues.
                    </p>
                  </div>
                )}

              <p className="text-xs leading-relaxed text-muted-foreground">
                {statusConfirmWorkflow.isActive
                  ? "Deactivating prevents new projects and allocations from selecting this workflow. Submitted timesheets continue using their saved version snapshot."
                  : "Activating makes this workflow selectable across projects and employee allocations again."}
              </p>

              {statusError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {statusError}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/30 px-6 py-3.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isPending}
              onClick={() => setStatusConfirmWorkflow(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="lg"
              variant={
                statusConfirmWorkflow?.isActive ? "destructive" : "default"
              }
              disabled={isPending}
              onClick={confirmToggleStatus}
            >
              {isPending
                ? "Updating…"
                : statusConfirmWorkflow?.isActive
                  ? "Deactivate workflow"
                  : "Activate workflow"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
