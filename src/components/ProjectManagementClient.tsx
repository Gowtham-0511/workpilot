"use client";

import React, { useMemo, useState, useTransition } from "react";
import WorkflowSelect from "./WorkflowSelect";
import type { WorkflowOption } from "../lib/workflows/rules";
import CustomFieldsEditor from "./CustomFieldsEditor";
import { customFieldsFormSchema, readCustomFields, type CustomFieldsFormInput, type CustomFieldsForm } from "../lib/custom-fields";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import type { TaskOption } from "@/lib/tasks/rules";
import type {
  EnrichedProject,
  EnrichedProjectClient,
  EnrichedProjectDM,
  ProjectPortfolioMetrics,
  ProjectStatusType,
} from "@/lib/projects/rules";
import type { BillingModelOption } from "@/lib/billing-models/rules";
import { selectableBillingModels } from "@/lib/billing-models/rules";
import { billingModelBadgeClass, billingModelOptionLabel } from "./billingModelStyles";
import {
  DELIVERY_MANAGER_REQUIRED_MESSAGE,
  DUPLICATE_PROJECT_NAME_MESSAGE,
  END_DATE_BEFORE_START_DATE_MESSAGE,
  findDuplicateProjectByName,
  isEndDateOnOrAfterStartDate,
  PROJECT_MANAGER_REQUIRED_MESSAGE,
  projectFormSchema,
  type ProjectFormInput,
} from "@/lib/projects/rules";
import {
  clearProjectDraft,
  readProjectDraft,
  saveProjectDraft,
  type ProjectDraftPayload,
} from "@/lib/projects/draft";
import { upsertProject } from "@/actions/admin";
import { csvCell } from "@/lib/reports/analytics";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Edit2,
  X,
  Loader2,
  Search,
  Calendar,
  User,
  Users,
  FolderKanban,
  Check,
  Copy,
  Download,
  LayoutGrid,
  Table as TableIcon,
  Eye,
  Coins,
  Briefcase,
  ShieldCheck,
  Scale,
  Building2,
  ExternalLink,
  ArrowUpDown,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Props & Constants                                                  */
/* ------------------------------------------------------------------ */

interface ProjectManagementClientProps {
  initialProjects: EnrichedProject[];
  clients: EnrichedProjectClient[];
  tasks: TaskOption[];
  deliveryManagers?: EnrichedProjectDM[];
  metrics?: ProjectPortfolioMetrics;
  workflowOptions?: WorkflowOption[];
  billingModels: BillingModelOption[];
}

const STATUS_BADGES: Record<string, { label: string; badgeClass: string; dotClass: string }> = {
  ACTIVE: {
    label: "Active",
    badgeClass: "bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400",
    dotClass: "bg-emerald-500",
  },
  PLANNING: {
    label: "Planning",
    badgeClass: "bg-sky-500/10 text-sky-600 ring-1 ring-inset ring-sky-500/20 dark:text-sky-400",
    dotClass: "bg-sky-500",
  },
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-muted text-muted-foreground ring-1 ring-inset ring-border",
    dotClass: "bg-muted-foreground",
  },
  ON_HOLD: {
    label: "On Hold",
    badgeClass: "bg-amber-500/10 text-amber-600 ring-1 ring-inset ring-amber-500/20 dark:text-amber-400",
    dotClass: "bg-amber-500",
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "bg-violet-500/10 text-violet-600 ring-1 ring-inset ring-violet-500/20 dark:text-violet-400",
    dotClass: "bg-violet-500",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "bg-rose-500/10 text-rose-600 ring-1 ring-inset ring-rose-500/20 dark:text-rose-400",
    dotClass: "bg-rose-500",
  },
};

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50";

const FIELD_LABEL =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function ProjectManagementClient({
  initialProjects,
  clients,
  tasks,
  deliveryManagers = [],
  metrics,
  workflowOptions = [],
  billingModels,
}: ProjectManagementClientProps) {
  const router = useRouter();

  /** New projects inherit the client's billing model when it is still active. */
  const defaultBillingModelId = (clientId: string): string => {
    const clientModelId = clients.find((c) => c.id === clientId)?.billingModelId;
    const active = billingModels.filter((model) => model.isActive);
    return active.find((model) => model.id === clientModelId)?.id ?? active[0]?.id ?? "";
  };
  const [projects, setClientsProjects] = useState<EnrichedProject[]>(initialProjects);

  // Sync state if initialProjects updates
  React.useEffect(() => {
    setClientsProjects(initialProjects);
  }, [initialProjects]);

  // Filters & View State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectStatusType>("ALL");
  const [billingModelFilter, setBillingModelFilter] = useState<string>("ALL");
  const [clientFilter, setClientFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<
    "code-asc" | "name-asc" | "name-desc" | "start-desc" | "members-desc"
  >("code-asc");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Transitions
  const [isPending, startTransition] = useTransition();

  // Dialog & Inspection State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inspectProject, setInspectProject] = useState<EnrichedProject | null>(null);
  const [statusConfirmProject, setStatusConfirmProject] = useState<EnrichedProject | null>(null);
  const [statusError, setStatusError] = useState("");
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [pendingDraft, setPendingDraft] = useState<ProjectDraftPayload | null>(null);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Form State using React Hook Form & Zod
  const {
    register,
    handleSubmit: submitForm,
    reset,
    control,
    setValue,
    trigger,
    formState: { errors, touchedFields, isSubmitted, isDirty },
  } = useForm<ProjectFormInput>({
    mode: "all",
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      approvalWorkflowId: workflowOptions.find(workflow => workflow.name === "Country-based project approvals")?.id ?? "",
      projectCode: "",
      name: "",
      description: "",
      clientId: clients[0]?.id || "",
      offshoreLeadId: null,
      onsiteLeadId: null,
      projectManagerId: "",
      deliveryManagerId: "",
      billingModelId: defaultBillingModelId(clients[0]?.id || ""),
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      status: "ACTIVE",
      isActive: true,
      taskIds: [],
      includeDefaultTasks: true,
    },
  });

  const customForm = useForm<CustomFieldsFormInput, unknown, CustomFieldsForm>({
    resolver: zodResolver(customFieldsFormSchema), defaultValues: { customFields: [] },
  });

  const formData = useWatch({ control }) as ProjectFormInput;
  const customFormValues = useWatch({ control: customForm.control });
  const hasUnsavedChanges =
    isDirty || customForm.formState.isDirty || hasRestoredDraft;

  // Check for any previously saved draft when returning to this page.
  React.useEffect(() => {
    setPendingDraft(readProjectDraft());
  }, []);

  // Persist unsaved Create/Edit form changes to sessionStorage so navigation/refresh does not lose input.
  React.useEffect(() => {
    if (!isModalOpen || !hasUnsavedChanges) return;
    const draft: ProjectDraftPayload = {
      editProjectId,
      values: formData,
      customFields: customForm.getValues().customFields ?? [],
      savedAt: new Date().toISOString(),
    };
    saveProjectDraft(draft);
    setPendingDraft(draft);
  }, [isModalOpen, hasUnsavedChanges, editProjectId, formData, customFormValues]);

  // Warn the user before leaving/reloading the tab if the project form has unsaved edits.
  React.useEffect(() => {
    if (!isModalOpen || !hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isModalOpen, hasUnsavedChanges]);
  const duplicateNameProject = useMemo(
    () => findDuplicateProjectByName(projects, formData.name ?? "", editProjectId),
    [projects, formData.name, editProjectId]
  );
  const projectNameError =
    errors.name?.message ??
    (duplicateNameProject ? DUPLICATE_PROJECT_NAME_MESSAGE : undefined);
  const hasInvalidDateRange = !isEndDateOnOrAfterStartDate(
    formData.startDate,
    formData.endDate
  );
  const endDateError =
    errors.endDate?.message ??
    (hasInvalidDateRange ? END_DATE_BEFORE_START_DATE_MESSAGE : undefined);
  const projectManagerError =
    errors.projectManagerId?.message ??
    ((editProjectId || touchedFields.projectManagerId || isSubmitted) &&
    !formData.projectManagerId
      ? PROJECT_MANAGER_REQUIRED_MESSAGE
      : undefined);
  const deliveryManagerError =
    errors.deliveryManagerId?.message ??
    ((editProjectId || touchedFields.deliveryManagerId || isSubmitted) &&
    !formData.deliveryManagerId
      ? DELIVERY_MANAGER_REQUIRED_MESSAGE
      : undefined);

  // Active models, plus the edited project's current model even if finance has since deactivated it.
  const billingModelChoices = selectableBillingModels(
    billingModels,
    projects.find((p) => p.id === editProjectId)?.billingModelId
  );

  /* ------------------------------------------------------------------ */
  /*  Filter & Sort Logic                                               */
  /* ------------------------------------------------------------------ */

  const filteredProjects = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return projects
      .filter((proj) => {
        // Keyword Search
        if (q) {
          const matchCode = proj.projectCode.toLowerCase().includes(q);
          const matchName = proj.name.toLowerCase().includes(q);
          const matchDesc = proj.description?.toLowerCase().includes(q) ?? false;
          const matchClient = proj.client?.name.toLowerCase().includes(q) ?? false;
          const matchDm =
            proj.deliveryManager?.displayName.toLowerCase().includes(q) ||
            (proj.deliveryManager?.email.toLowerCase().includes(q) ?? false);

          if (!matchCode && !matchName && !matchDesc && !matchClient && !matchDm) {
            return false;
          }
        }

        // Status Filter
        if (statusFilter !== "ALL" && proj.status !== statusFilter) {
          return false;
        }

        // Billing Model Filter
        if (billingModelFilter !== "ALL" && proj.billingModelId !== billingModelFilter) {
          return false;
        }

        // Client Filter
        if (clientFilter !== "ALL" && proj.clientId !== clientFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "code-asc":
            return a.projectCode.localeCompare(b.projectCode);
          case "name-asc":
            return a.name.localeCompare(b.name);
          case "name-desc":
            return b.name.localeCompare(a.name);
          case "start-desc":
            return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
          case "members-desc":
            return (b.members?.length || 0) - (a.members?.length || 0);
          default:
            return 0;
        }
      });
  }, [projects, searchTerm, statusFilter, billingModelFilter, clientFilter, sortBy]);

  /* ------------------------------------------------------------------ */
  /*  Modal Openers                                                     */
  /* ------------------------------------------------------------------ */

  const openAddModal = () => {
    const savedDraft = readProjectDraft(null);
    setEditProjectId(null);
    setShowDiscardConfirm(false);
    if (savedDraft) {
      customForm.reset({ customFields: savedDraft.customFields });
      reset(savedDraft.values);
      setHasRestoredDraft(true);
    } else {
      customForm.reset({ customFields: [] });
      reset({
        approvalWorkflowId: workflowOptions.find(workflow => workflow.name === "Country-based project approvals")?.id ?? "",
        projectCode: "",
        name: "",
        description: "",
        clientId: clients[0]?.id || "",
        offshoreLeadId: null,
        onsiteLeadId: null,
        projectManagerId: "",
        deliveryManagerId: "",
        billingModelId: defaultBillingModelId(clients[0]?.id || ""),
        startDate: new Date().toISOString().split("T")[0],
        endDate: "",
        status: "ACTIVE",
        isActive: true,
        taskIds: [],
        includeDefaultTasks: true,
      });
      setHasRestoredDraft(false);
    }
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (proj: EnrichedProject) => {
    const savedDraft = readProjectDraft(proj.id);
    setEditProjectId(proj.id);
    setShowDiscardConfirm(false);
    if (savedDraft) {
      customForm.reset({ customFields: savedDraft.customFields });
      reset({ ...savedDraft.values, id: proj.id });
      setHasRestoredDraft(true);
    } else {
      customForm.reset({ customFields: readCustomFields(proj.customFields) });
      reset({
        id: proj.id,
        approvalWorkflowId: proj.approvalWorkflowId ?? "",
        projectCode: proj.projectCode,
        name: proj.name,
        description: proj.description || "",
        clientId: proj.clientId,
        offshoreLeadId: proj.offshoreLeadId ?? null,
        onsiteLeadId: proj.onsiteLeadId ?? null,
        projectManagerId: proj.projectManagerId ?? "",
        deliveryManagerId: proj.deliveryManagerId ?? "",
        billingModelId: proj.billingModelId,
        startDate: new Date(proj.startDate).toISOString().split("T")[0],
        endDate: proj.endDate
          ? new Date(proj.endDate).toISOString().split("T")[0]
          : "",
        status: proj.status,
        isActive: proj.isActive,
        taskIds: proj.projectActivities.flatMap((activity) =>
          activity.taskId ? [activity.taskId] : []
        ),
        includeDefaultTasks: false,
      });
      setHasRestoredDraft(false);
    }
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const resumeSavedDraft = () => {
    const draft = readProjectDraft();
    if (!draft) {
      setPendingDraft(null);
      return;
    }
    setEditProjectId(draft.editProjectId);
    customForm.reset({ customFields: draft.customFields });
    reset(draft.values);
    setHasRestoredDraft(true);
    setShowDiscardConfirm(false);
    setErrorMsg("");
    setSuccessMsg("");
    setIsModalOpen(true);
  };

  const discardSavedDraft = () => {
    clearProjectDraft();
    setPendingDraft(null);
    setHasRestoredDraft(false);
  };

  const requestCloseModal = () => {
    if (isPending) return;
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    setIsModalOpen(false);
  };

  const confirmDiscardModal = () => {
    clearProjectDraft();
    setPendingDraft(null);
    setHasRestoredDraft(false);
    setShowDiscardConfirm(false);
    setIsModalOpen(false);
  };

  /* ------------------------------------------------------------------ */
  /*  Form Submission                                                   */
  /* ------------------------------------------------------------------ */

  const handleFormSubmit = submitForm(async (values) => {
    if (findDuplicateProjectByName(projects, values.name, editProjectId)) {
      setErrorMsg(DUPLICATE_PROJECT_NAME_MESSAGE);
      return;
    }
    if (!isEndDateOnOrAfterStartDate(values.startDate, values.endDate)) {
      setErrorMsg(END_DATE_BEFORE_START_DATE_MESSAGE);
      return;
    }
    if (!await customForm.trigger()) return;
    setErrorMsg("");
    setSuccessMsg("");

    startTransition(async () => {
      try {
        const res = await upsertProject({
          id: editProjectId || undefined,
          projectCode: values.projectCode,
          approvalWorkflowId: values.approvalWorkflowId || null,
          customFields: customForm.getValues().customFields,
          name: values.name,
          description: values.description || undefined,
          clientId: values.clientId,
          offshoreLeadId: values.offshoreLeadId || null,
          onsiteLeadId: values.onsiteLeadId || null,
          projectManagerId: values.projectManagerId || null,
          deliveryManagerId: values.deliveryManagerId || null,
          billingModelId: values.billingModelId,
          startDate: values.startDate,
          endDate: values.endDate || undefined,
          status: values.status,
          isActive: values.isActive,
          taskIds: values.taskIds,
          includeDefaultTasks: values.includeDefaultTasks,
        });

        if (res.success && res.project) {
          clearProjectDraft();
          setPendingDraft(null);
          setHasRestoredDraft(false);
          setShowDiscardConfirm(false);
          setSuccessMsg(
            editProjectId
              ? `Project "${values.name}" successfully updated.`
              : `Project "${values.name}" successfully created.`
          );
          setTimeout(() => {
            setIsModalOpen(false);
            router.refresh();
          }, 750);
        } else {
          setErrorMsg(res.error || "Failed to save project.");
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to save project.");
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /*  Toggle Active Status with Confirmation Dialog                     */
  /* ------------------------------------------------------------------ */

  const openStatusConfirm = (proj: EnrichedProject) => {
    setStatusError("");
    setStatusConfirmProject(proj);
  };

  const confirmToggleProjectStatus = (proj: EnrichedProject) => {
    setStatusError("");
    startTransition(async () => {
      try {
        const res = await upsertProject({
          id: proj.id,
          approvalWorkflowId: proj.approvalWorkflowId ?? undefined,
      projectCode: proj.projectCode,
          name: proj.name,
          description: proj.description || undefined,
          clientId: proj.clientId,
          projectManagerId: proj.projectManagerId ?? "",
          deliveryManagerId: proj.deliveryManagerId ?? "",
          billingModelId: proj.billingModelId,
          startDate: proj.startDate,
          endDate: proj.endDate || undefined,
          status: proj.status,
          isActive: !proj.isActive,
        });

        if (res.success) {
          setClientsProjects((prev) =>
            prev.map((p) => (p.id === proj.id ? { ...p, isActive: !p.isActive } : p))
          );
          setStatusConfirmProject(null);
          router.refresh();
        } else {
          setStatusError(res.error || "Failed to update project status.");
        }
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : "An unexpected error occurred."
        );
      }
    });
  };

  /* ------------------------------------------------------------------ */
  /*  CSV Export                                                        */
  /* ------------------------------------------------------------------ */

  const exportProjectsCsv = () => {
    const headers = [
      "Project Code",
      "Project Name",
      "Client",
      "Delivery Manager",
      "Billing Model",
      "Status",
      "Active",
      "Start Date",
      "End Date",
      "Staffed Members Count",
      "Mapped Tasks Count",
    ];

    const rows = filteredProjects.map((p) => [
      p.projectCode,
      p.name,
      p.client?.name || "",
      p.deliveryManager?.displayName || "Unassigned",
      p.billingModel.name,
      p.status,
      p.isActive ? "ACTIVE" : "INACTIVE",
      new Date(p.startDate).toLocaleDateString(),
      p.endDate ? new Date(p.endDate).toLocaleDateString() : "Ongoing",
      p.members?.length || 0,
      p.projectActivities?.length || 0,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_projects_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ------------------------------------------------------------------ */
  /*  Copy Code Helper                                                  */
  /* ------------------------------------------------------------------ */

  const copyProjectCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-6">
      {pendingDraft && !isModalOpen && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-xs"
        >
          <span className="text-foreground">
            You have an unsaved{" "}
            <strong>
              {pendingDraft.editProjectId ? "project edit" : "new project"}
            </strong>{" "}
            draft
            {pendingDraft.values.name ? ` ("${pendingDraft.values.name}")` : ""}.
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={discardSavedDraft}
            >
              Discard Draft
            </Button>
            <Button type="button" size="sm" onClick={resumeSavedDraft}>
              Resume Draft
            </Button>
          </div>
        </div>
      )}

      {/* ─── Filter & Workspace Controls Bar ─── */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search bar & quick filters */}
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search code, project name, client, DM..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search projects"
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Status Filter Segmented Control */}
            <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "ALL"
                    ? "bg-card font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({projects.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ACTIVE")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "ACTIVE"
                    ? "bg-card font-semibold text-emerald-600 shadow-xs dark:text-emerald-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Active ({projects.filter((p) => p.status === "ACTIVE").length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("PLANNING")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "PLANNING"
                    ? "bg-card font-semibold text-sky-600 shadow-xs dark:text-sky-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Planning ({projects.filter((p) => p.status === "PLANNING").length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("COMPLETED")}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === "COMPLETED"
                    ? "bg-card font-semibold text-violet-600 shadow-xs dark:text-violet-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Completed ({projects.filter((p) => p.status === "COMPLETED").length})
              </button>
            </div>

            {/* Client Dropdown Filter */}
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              aria-label="Filter by client"
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition hover:border-ring focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="ALL">All Clients</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Billing Model Dropdown Filter */}
            <select
              value={billingModelFilter}
              onChange={(e) => setBillingModelFilter(e.target.value)}
              aria-label="Filter by billing model"
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground outline-none transition hover:border-ring focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="ALL">All Billing Models</option>
              {billingModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {billingModelOptionLabel(model)}
                </option>
              ))}
            </select>
          </div>

          {/* Action Tools & Primary CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Sort Selector */}
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/20 px-2 py-1 text-xs">
              <ArrowUpDown className="size-3 text-muted-foreground" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | "code-asc"
                      | "name-asc"
                      | "name-desc"
                      | "start-desc"
                      | "members-desc"
                  )
                }
                aria-label="Sort projects"
                className="bg-transparent text-xs font-medium text-foreground outline-none"
              >
                <option value="code-asc">Code (A → Z)</option>
                <option value="name-asc">Name (A → Z)</option>
                <option value="name-desc">Name (Z → A)</option>
                <option value="start-desc">Recently Started</option>
                <option value="members-desc">Most Staffed</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === "grid"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === "table"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TableIcon className="size-4" />
              </button>
            </div>

            {/* Export CSV Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportProjectsCsv}
              disabled={filteredProjects.length === 0}
              className="h-9 gap-1.5 text-xs font-medium active:scale-[0.98] transition"
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </Button>

            {/* Create Project CTA */}
            <Button
              type="button"
              size="sm"
              onClick={openAddModal}
              className="h-9 gap-1.5 bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 active:scale-[0.98]"
            >
              <Plus className="size-4" />
              <span>Create Project</span>
            </Button>
          </div>
        </div>

        {/* Filter Summary Tags */}
        {(searchTerm ||
          statusFilter !== "ALL" ||
          billingModelFilter !== "ALL" ||
          clientFilter !== "ALL") && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
            <span className="text-muted-foreground">Active filters:</span>
            {searchTerm && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Search: &ldquo;{searchTerm}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {statusFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Status: {statusFilter}
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {billingModelFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Model: {billingModels.find((model) => model.id === billingModelFilter)?.name}
                <button
                  type="button"
                  onClick={() => setBillingModelFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {clientFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                Client: {clients.find((c) => c.id === clientFilter)?.name}
                <button
                  type="button"
                  onClick={() => setClientFilter("ALL")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
                setBillingModelFilter("ALL");
                setClientFilter("ALL");
              }}
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Reset all filters
            </button>
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              Showing {filteredProjects.length} of {projects.length} projects
            </span>
          </div>
        )}
      </div>

      {/* ─── Projects Presentation Area ─── */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <FolderKanban className="size-6" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            {projects.length === 0
              ? "No projects created yet"
              : "No matching projects found"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {projects.length === 0
              ? "Get started by creating your first delivery project and provisioning reusable task packages."
              : "No projects matched your active filter or search criteria. Try adjusting keywords or resetting filters."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {projects.length === 0 ? (
              <Button
                type="button"
                onClick={openAddModal}
                className="gap-1.5 bg-primary text-xs font-semibold"
              >
                <Plus className="size-4" /> Create First Project
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("ALL");
                  setBillingModelFilter("ALL");
                  setClientFilter("ALL");
                }}
                className="text-xs"
              >
                Clear all filters
              </Button>
            )}
          </div>
        </div>
      ) : viewMode === "grid" ? (
        /* ─── Grid / Bento Dossier View ─── */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredProjects.map((proj) => {
            const statusConfig = STATUS_BADGES[proj.status] || {
              label: proj.status,
              badgeClass: "bg-muted text-muted-foreground",
              dotClass: "bg-muted-foreground",
            };
            const activeMembers = proj.members?.filter((m) => m.isActive) || [];

            return (
              <div
                key={proj.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition duration-200 hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  {/* Top Bar: Code, Status & Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Project Code Pill with Copy Action */}
                      <button
                        type="button"
                        onClick={() => copyProjectCode(proj.projectCode)}
                        title="Click to copy project code"
                        className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 px-2.5 py-1 font-mono text-xs font-bold text-primary transition hover:bg-primary/10"
                      >
                        <span>{proj.projectCode}</span>
                        {copiedCode === proj.projectCode ? (
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="size-3 text-primary/60 opacity-0 group-hover:opacity-100 transition" />
                        )}
                      </button>

                      {/* Status Badge */}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusConfig.badgeClass}`}
                      >
                        <span className={`size-1.5 rounded-full ${statusConfig.dotClass}`} />
                        {statusConfig.label}
                      </span>

                      {!proj.isActive && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-inset ring-border">
                          Inactive Contract
                        </span>
                      )}
                    </div>

                    {/* Quick Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setInspectProject(proj)}
                        title="View Full Project Dossier"
                        className="rounded-lg border border-border bg-muted/40 p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Eye className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(proj)}
                        title="Edit Project Configuration"
                        className="rounded-lg border border-border bg-muted/40 p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Project Name & Client */}
                  <div className="mt-3.5">
                    <h3 className="font-display text-lg font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                      {proj.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Building2 className="size-3.5 text-muted-foreground" />
                      <span className="font-medium text-foreground">
                        {proj.client?.name || "Unassigned Client"}
                      </span>
                      {proj.client?.currency && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          ({proj.client.currency})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="mt-2.5 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                    {proj.description || "No project scope details provided."}
                  </p>

                  {/* Attributes Strip */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                        billingModelBadgeClass(proj.billingModel.behavior)
                      }`}
                    >
                      <span>{proj.billingModel.name}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1 text-foreground">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      <span>{new Date(proj.startDate).toLocaleDateString()}</span>
                      <span className="text-muted-foreground">→</span>
                      <span>
                        {proj.endDate
                          ? new Date(proj.endDate).toLocaleDateString()
                          : "Ongoing"}
                      </span>
                    </span>
                  </div>

                  {/* Delivery Manager Card */}
                  <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span className="flex items-center gap-1.5 uppercase tracking-wider">
                        <User className="size-3 text-primary" />
                        Delivery Leadership
                      </span>
                      <Link
                        href="/dashboard/finance/allocations"
                        className="text-[10px] font-medium text-primary hover:underline"
                      >
                        Manage Staffing →
                      </Link>
                    </div>

                    {proj.deliveryManager ? (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground truncate">
                            {proj.deliveryManager.displayName}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {proj.deliveryManager.email}
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-[10px] shrink-0">
                          Delivery Manager
                        </Badge>
                      </div>
                    ) : (
                      <div className="mt-1.5 flex items-center justify-between text-xs text-amber-600 dark:text-amber-400">
                        <span>No Delivery Manager assigned.</span>
                        <Link
                          href="/dashboard/finance/allocations"
                          className="font-semibold underline underline-offset-2 hover:text-amber-700"
                        >
                          Assign in Allocations
                        </Link>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: Staffing, Tasks & Actions */}
                <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs">
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="size-3.5 text-primary" />
                      <strong className="font-semibold text-foreground tabular-nums">
                        {activeMembers.length}
                      </strong>{" "}
                      {activeMembers.length === 1 ? "Staffed" : "Staffed"}
                    </span>
                    <span className="text-border">·</span>
                    <span className="flex items-center gap-1">
                      <Sparkles className="size-3.5 text-sky-500" />
                      <strong className="font-semibold text-foreground tabular-nums">
                        {proj.projectActivities?.length || 0}
                      </strong>{" "}
                      Tasks
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openStatusConfirm(proj)}
                      disabled={isPending}
                      className="cursor-pointer text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
                    >
                      {proj.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <span className="text-border">·</span>
                    <button
                      type="button"
                      onClick={() => setInspectProject(proj)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-primary transition hover:underline"
                    >
                      <span>View Dossier</span>
                      <ExternalLink className="size-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ─── High-Density Ledger Table View ─── */
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="w-32 font-semibold">Project Code</TableHead>
                <TableHead className="font-semibold">Project Name &amp; Client</TableHead>
                <TableHead className="w-28 text-center font-semibold">Status</TableHead>
                <TableHead className="w-36 font-semibold">Billing Model</TableHead>
                <TableHead className="font-semibold">Delivery Manager</TableHead>
                <TableHead className="w-48 font-semibold">Timeline</TableHead>
                <TableHead className="w-24 text-center font-semibold">Staffed</TableHead>
                <TableHead className="w-24 text-center font-semibold">Tasks</TableHead>
                <TableHead className="w-32 text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProjects.map((proj) => {
                const statusConfig = STATUS_BADGES[proj.status] || {
                  label: proj.status,
                  badgeClass: "bg-muted text-muted-foreground",
                  dotClass: "bg-muted-foreground",
                };

                return (
                  <TableRow
                    key={proj.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => setInspectProject(proj)}
                  >
                    {/* Project Code */}
                    <TableCell className="font-mono text-xs font-bold text-primary">
                      <div className="flex items-center gap-1.5">
                        <span>{proj.projectCode}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyProjectCode(proj.projectCode);
                          }}
                          className="text-muted-foreground hover:text-foreground p-0.5 rounded"
                          title="Copy project code"
                        >
                          {copiedCode === proj.projectCode ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3 opacity-60 hover:opacity-100" />
                          )}
                        </button>
                      </div>
                    </TableCell>

                    {/* Name & Client */}
                    <TableCell>
                      <div className="font-semibold text-foreground">{proj.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate max-w-xs">
                        {proj.client?.name}
                      </div>
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusConfig.badgeClass}`}
                      >
                        <span className={`size-1 rounded-full ${statusConfig.dotClass}`} />
                        {statusConfig.label}
                      </span>
                    </TableCell>

                    {/* Billing Model */}
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          billingModelBadgeClass(proj.billingModel.behavior)
                        }`}
                      >
                        {proj.billingModel.name}
                      </span>
                    </TableCell>

                    {/* Delivery Manager */}
                    <TableCell>
                      {proj.deliveryManager ? (
                        <div className="text-xs">
                          <div className="font-medium text-foreground">
                            {proj.deliveryManager.displayName}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                            {proj.deliveryManager.email}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs italic text-amber-600">Unassigned</span>
                      )}
                    </TableCell>

                    {/* Timeline */}
                    <TableCell className="text-xs tabular-nums text-foreground">
                      <div>{new Date(proj.startDate).toLocaleDateString()}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {proj.endDate
                          ? `to ${new Date(proj.endDate).toLocaleDateString()}`
                          : "Ongoing"}
                      </div>
                    </TableCell>

                    {/* Staffed Members */}
                    <TableCell className="text-center font-mono font-semibold tabular-nums text-foreground">
                      {proj.members?.length || 0}
                    </TableCell>

                    {/* Tasks */}
                    <TableCell className="text-center font-mono font-semibold tabular-nums text-foreground">
                      {proj.projectActivities?.length || 0}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setInspectProject(proj)}
                          title="View Project Dossier"
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openEditModal(proj)}
                          title="Edit Project Configuration"
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <button
                          type="button"
                          onClick={() => openStatusConfirm(proj)}
                          disabled={isPending}
                          title={proj.isActive ? "Deactivate Project" : "Activate Project"}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                            proj.isActive
                              ? "text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              : "text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {proj.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ─── Project Dossier Quick View Modal ─── */}
      <Dialog
        open={!!inspectProject}
        onOpenChange={(open) => !open && setInspectProject(null)}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-3xl md:max-w-4xl max-h-[88dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          {inspectProject && (
            <div className="space-y-6 w-full min-w-0 max-w-full">
              <DialogHeader className="space-y-2 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-primary/20 bg-primary/5 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                    {inspectProject.projectCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGES[inspectProject.status]?.badgeClass
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        STATUS_BADGES[inspectProject.status]?.dotClass
                      }`}
                    />
                    {STATUS_BADGES[inspectProject.status]?.label || inspectProject.status}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      inspectProject.isActive
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20"
                        : "bg-muted text-muted-foreground ring-1 ring-border"
                    }`}
                  >
                    {inspectProject.isActive ? "Active Contract" : "Inactive Contract"}
                  </span>
                </div>
                <DialogTitle className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {inspectProject.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Client Account: {inspectProject.client?.name}
                </DialogDescription>
              </DialogHeader>

              {/* Master Commercial Meta */}
              <div className="grid grid-cols-2 gap-3.5 rounded-xl border border-border bg-muted/30 p-4 text-xs sm:grid-cols-4 w-full min-w-0">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Associated Client
                  </span>
                  <span className="mt-1 block font-semibold text-foreground truncate" title={inspectProject.client?.name}>
                    {inspectProject.client?.name}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Delivery Manager
                  </span>
                  <span className="mt-1 block font-semibold text-foreground truncate">
                    {inspectProject.deliveryManager?.displayName || "Unassigned"}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Billing Model
                  </span>
                  <span className="mt-1 block font-semibold text-foreground truncate">
                    {inspectProject.billingModel.name}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Project Timeline
                  </span>
                  <span className="mt-1 block font-mono font-medium text-foreground text-[11px]">
                    {new Date(inspectProject.startDate).toLocaleDateString()} →{" "}
                    {inspectProject.endDate
                      ? new Date(inspectProject.endDate).toLocaleDateString()
                      : "Ongoing"}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="text-sm"><span className="text-muted-foreground">Project Manager: </span>{inspectProject.projectManager?.displayName || "Unassigned"}</div>
              {!!inspectProject.customFields?.length && (
                <section className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold">Custom fields</h3>
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {inspectProject.customFields.map((field) => <div key={field.name} className="min-w-0">
                      <dt className="break-words text-xs text-muted-foreground">{field.name}</dt>
                      <dd className="whitespace-pre-wrap break-words text-sm">{field.value || "—"}</dd>
                    </div>)}
                  </dl>
                </section>
              )}
              {inspectProject.description && (
                <div className="rounded-xl border border-border bg-card p-4 text-xs">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Scope of Work &amp; Description
                  </span>
                  <p className="mt-1.5 text-foreground leading-relaxed">
                    {inspectProject.description}
                  </p>
                </div>
              )}

              {/* Staffed Team Members */}
              <div className="w-full min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                    <Users className="size-3.5 text-primary" />
                    <span>Staffed Team Members ({inspectProject.members?.length || 0})</span>
                  </h4>
                  <Link
                    href="/dashboard/finance/allocations"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Manage in Allocations →
                  </Link>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 w-full min-w-0">
                  {inspectProject.members && inspectProject.members.length > 0 ? (
                    inspectProject.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex flex-col justify-between gap-1.5 rounded-xl border border-border bg-card p-3 text-xs min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {member.user.displayName}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {member.user.email}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-border/50 text-[11px]">
                          <span className="text-muted-foreground">{member.projectRole.name}</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Active
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full rounded-lg border border-dashed border-border p-4 text-center text-xs italic text-muted-foreground">
                      No team members currently staffed. Assign members via Allocations &amp; Staffing.
                    </div>
                  )}
                </div>
              </div>

              {/* Attached Reusable Tasks */}
              <div className="w-full min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                    <Sparkles className="size-3.5 text-primary" />
                    <span>Attached Tasks ({inspectProject.projectActivities?.length || 0})</span>
                  </h4>
                  <Link
                    href="/dashboard/finance/tasks"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Task Catalog →
                  </Link>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 w-full min-w-0">
                  {inspectProject.projectActivities &&
                  inspectProject.projectActivities.length > 0 ? (
                    inspectProject.projectActivities.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 text-xs min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {act.task?.name || "Custom Activity"}
                          </div>
                          {act.task?.isDefault && (
                            <span className="text-[10px] text-muted-foreground">Default Task</span>
                          )}
                        </div>
                        <Badge
                          variant={act.task?.billingType === "BILLABLE" ? "default" : "outline"}
                          className="text-[10px] shrink-0"
                        >
                          {act.task?.billingType || "BILLABLE"}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full rounded-lg border border-dashed border-border p-4 text-center text-xs italic text-muted-foreground">
                      No tasks mapped to this project.
                    </div>
                  )}
                </div>
              </div>

              {/* Dialog Footer */}
              <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-between sm:justify-between border-t border-border pt-4 bg-transparent p-0 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInspectProject(null)}
                >
                  Close
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={inspectProject.isActive ? "outline" : "default"}
                    onClick={() => {
                      const p = inspectProject;
                      setInspectProject(null);
                      openStatusConfirm(p);
                    }}
                    className={
                      inspectProject.isActive
                        ? "text-destructive hover:bg-destructive/10 border-destructive/20"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }
                  >
                    {inspectProject.isActive ? "Deactivate Project" : "Activate Project"}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      const p = inspectProject;
                      setInspectProject(null);
                      openEditModal(p);
                    }}
                    className="gap-1.5 bg-primary"
                  >
                    <Edit2 className="size-3.5" />
                    <span>Edit Project</span>
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Status Change Confirmation Dialog ─── */}
      <Dialog
        open={!!statusConfirmProject}
        onOpenChange={(open) => {
          if (!open && !isPending) {
            setStatusConfirmProject(null);
            setStatusError("");
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          {statusConfirmProject && (
            <div className="space-y-5 w-full min-w-0">
              <DialogHeader className="text-left space-y-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ring-1 ring-inset ${
                      statusConfirmProject.isActive
                        ? "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400"
                        : "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400"
                    }`}
                  >
                    {statusConfirmProject.isActive ? (
                      <AlertTriangle className="size-5" />
                    ) : (
                      <CheckCircle2 className="size-5" />
                    )}
                  </span>
                  <div>
                    <DialogTitle className="text-lg font-bold text-foreground">
                      {statusConfirmProject.isActive
                        ? "Deactivate Project"
                        : "Activate Project"}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {statusConfirmProject.name} ({statusConfirmProject.projectCode})
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Impact Overview */}
              {statusConfirmProject.isActive ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                    <p className="font-semibold">Governance &amp; Contracting Notice:</p>
                    <p className="mt-1 leading-relaxed text-amber-700 dark:text-amber-400">
                      Deactivating this project will prevent employees from submitting new timesheet entries
                      against this project.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Currently Staffed Members:</span>
                      <span className="font-display font-bold tabular-nums text-foreground">
                        {statusConfirmProject.members?.length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Client:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmProject.client?.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Historical Audit:</span>
                      <span className="font-medium text-foreground">
                        Past timesheet hours and invoice entries are preserved.
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
                    <p className="font-semibold">Reactivating Project:</p>
                    <p className="mt-1 leading-relaxed text-emerald-700 dark:text-emerald-400">
                      This project will immediately become available for delivery allocation, timesheet entry,
                      and task assignment.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Billing Model:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmProject.billingModel.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Delivery Manager:</span>
                      <span className="font-medium text-foreground">
                        {statusConfirmProject.deliveryManager?.displayName || "Unassigned"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {statusError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  {statusError}
                </div>
              )}

              <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4 bg-transparent p-0 w-full">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => {
                    setStatusConfirmProject(null);
                    setStatusError("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant={statusConfirmProject.isActive ? "destructive" : "default"}
                  disabled={isPending}
                  onClick={() => confirmToggleProjectStatus(statusConfirmProject)}
                  className="gap-1.5 font-semibold"
                >
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  <span>
                    {statusConfirmProject.isActive
                      ? "Yes, Deactivate Project"
                      : "Yes, Activate Project"}
                  </span>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Project Provisioning & Edit Modal (CRUD Dialog) ─── */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          if (open) {
            setIsModalOpen(true);
          } else {
            requestCloseModal();
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-3xl md:max-w-4xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-6 sm:p-7">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <FolderKanban className="size-5 text-primary" />
              <span>{editProjectId ? "Edit Project Details" : "Create New Project"}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Define project identification, client association, contractual billing model, and
              task packages.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} noValidate className="space-y-5 pt-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={FIELD_LABEL}>Project Code (Unique) *</label>
                <input
                  type="text"
                  required
                  aria-invalid={Boolean(errors.projectCode)}
                  {...register("projectCode")}
                  readOnly={!!editProjectId}
                  aria-describedby={editProjectId ? "project-code-help" : undefined}
                  placeholder="e.g. PRJ-ALPHA"
                  className={
                    errors.projectCode
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                />
                {errors.projectCode && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {errors.projectCode.message}
                  </p>
                )}
                {editProjectId && <p id="project-code-help" className="mt-1 text-xs text-muted-foreground">Project code cannot be changed after creation.</p>}
              </div>

              <div>
                <label htmlFor="project-name" className={FIELD_LABEL}>Project Name *</label>
                <input
                  id="project-name"
                  type="text"
                  required
                  aria-invalid={Boolean(projectNameError)}
                  {...register("name")}
                  placeholder="e.g. Workforce Enterprise Migration"
                  className={
                    projectNameError
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                />
                {projectNameError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {projectNameError}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className={FIELD_LABEL}>Scope of Work / Description</label>
                <textarea
                  {...register("description")}
                  placeholder="Briefly describe project deliverables and engagement milestones..."
                  rows={2}
                  className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring/40 resize-none"
                />
              </div>

              <div>
                <label className={FIELD_LABEL}>Associated Client *</label>
                <select
                  {...register("clientId", {
                    onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                      if (!editProjectId) {
                        setValue("billingModelId", defaultBillingModelId(event.target.value));
                      }
                    },
                  })}
                  className={INPUT_CLASS}
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="project-billing-model" className={FIELD_LABEL}>
                    Contractual Billing Mode *
                  </label>
                  <Link
                    href="/dashboard/finance/lookups?section=billingModels"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Manage (New Tab)
                  </Link>
                </div>
                <select
                  id="project-billing-model"
                  {...register("billingModelId")}
                  className={INPUT_CLASS}
                >
                  {billingModelChoices.length === 0 && (
                    <option value="">No active billing models</option>
                  )}
                  {billingModelChoices.map((model) => (
                    <option key={model.id} value={model.id}>
                      {billingModelOptionLabel(model)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={FIELD_LABEL}>Project Status *</label>
                <select {...register("status")} className={INPUT_CLASS}>
                  <option value="ACTIVE">Active</option>
                  <option value="PLANNING">Planning</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ON_HOLD">On Hold</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div>
                <label htmlFor="project-start-date" className={FIELD_LABEL}>Start Date *</label>
                <input
                  id="project-start-date"
                  type="date"
                  required
                  aria-invalid={Boolean(errors.startDate)}
                  {...register("startDate", {
                    onChange: () => {
                      if (formData.endDate) void trigger("endDate");
                    },
                  })}
                  className={
                    errors.startDate
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                />
                {errors.startDate && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {errors.startDate.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="project-end-date" className={FIELD_LABEL}>Target End Date (Optional)</label>
                <input
                  id="project-end-date"
                  type="date"
                  min={formData.startDate || undefined}
                  aria-invalid={Boolean(endDateError)}
                  {...register("endDate")}
                  className={
                    endDateError
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                />
                {endDateError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {endDateError}
                  </p>
                )}
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center gap-2 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  {...register("isActive")}
                  className="size-4 rounded border-input text-primary focus:ring-primary/40"
                />
                <span>Account is Active and Available for Team Staffing</span>
              </label>
            </div>

            <fieldset disabled={isPending} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-sm font-semibold">Project leadership</legend>
              <div>
                <label htmlFor="project-manager" className={FIELD_LABEL}>Project Manager *</label>
                <select
                  id="project-manager"
                  required
                  aria-invalid={Boolean(projectManagerError)}
                  {...register("projectManagerId")}
                  className={
                    projectManagerError
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                >
                  <option value="">Select Project Manager</option>
                  {deliveryManagers.map(manager => <option key={manager.id} value={manager.id}>{manager.displayName} ({manager.email})</option>)}
                </select>
                {projectManagerError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {projectManagerError}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="delivery-manager" className={FIELD_LABEL}>Delivery Manager *</label>
                <select
                  id="delivery-manager"
                  required
                  aria-invalid={Boolean(deliveryManagerError)}
                  {...register("deliveryManagerId")}
                  className={
                    deliveryManagerError
                      ? `${INPUT_CLASS} border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40`
                      : INPUT_CLASS
                  }
                >
                  <option value="">Select Delivery Manager</option>
                  {deliveryManagers.map(manager => <option key={manager.id} value={manager.id}>{manager.displayName} ({manager.email})</option>)}
                </select>
                {deliveryManagerError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                    {deliveryManagerError}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="offshoreLead-project" className={FIELD_LABEL}>Offshore Lead</label>
                <select id="offshoreLead-project" {...register("offshoreLeadId", { setValueAs: value => value || null })} className={INPUT_CLASS}>
                  <option value="">Unassigned</option>
                  {deliveryManagers.map(user => <option key={user.id} value={user.id}>{user.displayName} ({user.email})</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="onsiteLead-project" className={FIELD_LABEL}>On-site Lead</label>
                <select id="onsiteLead-project" {...register("onsiteLeadId", { setValueAs: value => value || null })} className={INPUT_CLASS}>
                  <option value="">Unassigned</option>
                  {deliveryManagers.map(user => <option key={user.id} value={user.id}>{user.displayName} ({user.email})</option>)}
                </select>
              </div>
              {!deliveryManagers.length && <p role="status" className="text-sm text-muted-foreground sm:col-span-2">No active users are available to assign as managers.</p>}
            </fieldset>

            <WorkflowSelect options={workflowOptions} value={formData.approvalWorkflowId ?? ""} onChange={id => setValue("approvalWorkflowId", id, { shouldDirty: true })} disabled={isPending} label="Default approval workflow" />

            {/* Allocations Staffing Notice */}
            <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground flex items-center justify-between">
              <span>
                Team member staffing is configured in{" "}
                <strong className="text-foreground">Finance → Allocations</strong>.
              </span>
              <Link
                href="/dashboard/finance/allocations"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline shrink-0"
              >
                Go to Allocations (New Tab) →
              </Link>
            </div>

            {/* Reusable Task Packages Selection */}
            <fieldset className="space-y-3 border-t border-border pt-4" disabled={isPending}>
              <div className="flex items-center justify-between">
                <div>
                  <legend className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Project Task Packages
                  </legend>
                  <p className="text-[11px] text-muted-foreground">
                    Select reusable timesheet task activities for this project.
                  </p>
                </div>
                <Link
                  href="/dashboard/finance/tasks"
                  target="_blank"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Manage Task Catalog (New Tab) →
                </Link>
              </div>

              {!editProjectId && (
                <label className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("includeDefaultTasks")}
                    className="mt-0.5 size-4 rounded border-input text-primary focus:ring-primary/40"
                  />
                  <div>
                    <span className="font-semibold text-foreground">
                      Include Default Task Package
                    </span>
                    <span className="mt-0.5 block text-muted-foreground">
                      Automatically seeds standard enterprise default tasks marked in the Task Catalog.
                    </span>
                  </div>
                </label>
              )}

              <div className="wp-scroll max-h-52 divide-y divide-border overflow-y-auto overflow-x-hidden rounded-xl border border-border bg-card pr-1">
                {tasks
                  .filter((task) => task.isActive || (formData.taskIds ?? []).includes(task.id))
                  .map((task) => {
                    const includedByDefault =
                      !editProjectId &&
                      Boolean(formData.includeDefaultTasks) &&
                      task.isDefault &&
                      task.isActive;
                    const isChecked = includedByDefault || (formData.taskIds ?? []).includes(task.id);

                    return (
                      <label
                        key={task.id}
                        className="flex items-start gap-3 p-3 text-xs hover:bg-muted/30 transition cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={includedByDefault}
                          onChange={(e) => {
                            const currentTaskIds = formData.taskIds ?? [];
                            const newIds = e.target.checked
                              ? [...currentTaskIds, task.id]
                              : currentTaskIds.filter((id) => id !== task.id);
                            setValue("taskIds", newIds, {
                              shouldDirty: true,
                              shouldTouch: true,
                            });
                          }}
                          className="mt-0.5 size-4 rounded border-input text-primary focus:ring-primary/40"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{task.name}</span>
                            <Badge
                              variant={task.billingType === "BILLABLE" ? "default" : "outline"}
                              className="text-[9px]"
                            >
                              {task.billingType}
                            </Badge>
                            {task.isDefault && (
                              <span className="text-[10px] text-primary font-medium">
                                (Default)
                              </span>
                            )}
                          </div>
                          {task.description && (
                            <p className="mt-0.5 text-muted-foreground line-clamp-1">
                              {task.description}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                {tasks.length === 0 && (
                  <p className="p-4 text-xs italic text-muted-foreground text-center">
                    No reusable tasks found in catalog.
                  </p>
                )}
              </div>
            </fieldset>

            {/* Error & Success Banners */}
            <CustomFieldsEditor customForm={customForm} isPending={isPending} entityLabel="project" inputClass={INPUT_CLASS} />

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {successMsg}
              </div>
            )}

            {hasRestoredDraft && !successMsg && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs text-foreground">
                <span>Restored your unsaved project draft.</span>
                <button
                  type="button"
                  onClick={confirmDiscardModal}
                  className="font-semibold text-primary hover:underline"
                >
                  Discard Draft
                </button>
              </div>
            )}
            {showDiscardConfirm && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground"
              >
                <span className="font-medium">
                  You have unsaved changes. Discard them?
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDiscardConfirm(false)}
                  >
                    Keep Editing
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={confirmDiscardModal}
                  >
                    Discard Changes
                  </Button>
                </div>
              </div>
            )}

            <DialogFooter className="mx-0 mb-0 mt-6 flex flex-row items-center justify-end gap-2 border-t border-border pt-4 bg-transparent p-0 w-full">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={requestCloseModal}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending || hasInvalidDateRange || Boolean(duplicateNameProject)}
                className="gap-1.5 bg-primary font-semibold"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                <span>{editProjectId ? "Update Project" : "Create Project"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
