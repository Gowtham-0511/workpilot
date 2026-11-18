"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowDownAZ,
  ArrowUpZA,
  Check,
  ChevronDown,
  CircleDot,
  Download,
  Edit2,
  Filter,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table as TableIcon,
  TrendingUp,
  X,
} from "lucide-react";
import {
  taskSchema,
  taskNameKey,
  type TaskInput,
  type TaskOption,
  type EnrichedTaskOption,
} from "@/lib/tasks/rules";
import {
  upsertTask,
  toggleTaskActive,
  toggleTaskDefault,
  deleteTaskOrDeactivate,
} from "@/actions/tasks";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ------------------------------------------------------------------ */
/*  Types & constants                                                  */
/* ------------------------------------------------------------------ */

interface TaskCatalogClientProps {
  initialTasks?: EnrichedTaskOption[];
  tasks?: TaskOption[];
  hideHeader?: boolean;
}

const emptyTask: TaskInput = {
  name: "",
  description: "",
  billingType: "BILLABLE",
  isDefault: false,
  isActive: true,
};

const noTasks: EnrichedTaskOption[] = [];

type ActionResult =
  | { success: true; message?: string }
  | { success: false; error: string };

const ACCENTS = {
  emerald:
    "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
  sky: "bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-400",
  amber:
    "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400",
  violet:
    "bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:text-violet-400",
  rose: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
  neutral: "bg-muted text-muted-foreground ring-border",
} as const;

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

const FIELD_LABEL =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground";

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function TaskCatalogClient({
  initialTasks,
  tasks: fallbackTasks,
  hideHeader = false,
}: TaskCatalogClientProps) {
  const router = useRouter();
  const tasks: EnrichedTaskOption[] =
    initialTasks ?? fallbackTasks ?? noTasks;

  /* Filters & view state */
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [billingFilter, setBillingFilter] = useState("ALL");
  const [scopeFilter, setScopeFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name-asc");
  const [viewMode, setViewMode] = useState<"table" | "grid">("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);

  /* Dialog state */
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingTaskProjects, setViewingTaskProjects] =
    useState<EnrichedTaskOption | null>(null);
  const [deletingTask, setDeletingTask] =
    useState<EnrichedTaskOption | null>(null);

  /* Feedback */
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [formError, setFormError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: emptyTask,
  });

  const formName = useWatch({ control, name: "name" });
  const isDuplicateName =
    !!formName.trim() &&
    tasks.some(
      (task) =>
        task.id !== editingId &&
        taskNameKey(task.name) === taskNameKey(formName)
    );

  /* Derived data */
  const stats = useMemo(() => {
    const total = tasks.length;
    const active = tasks.filter((t) => t.isActive).length;
    const defaults = tasks.filter((t) => t.isDefault).length;
    const assignments = tasks.reduce(
      (sum, t) => sum + (t._count?.projectActivities ?? 0),
      0
    );
    const billable = tasks.filter(
      (t) => t.billingType === "BILLABLE"
    ).length;
    return { total, active, defaults, assignments, billable };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks
      .filter(
        (task) =>
          (!query ||
            `${task.name} ${task.description ?? ""}`
              .toLowerCase()
              .includes(query)) &&
          (statusFilter === "ALL" ||
            task.isActive === (statusFilter === "ACTIVE")) &&
          (billingFilter === "ALL" ||
            task.billingType === billingFilter) &&
          (scopeFilter === "ALL" ||
            task.isDefault === (scopeFilter === "DEFAULT"))
      )
      .sort((a, b) => {
        if (sortBy === "name-desc") return b.name.localeCompare(a.name);
        if (sortBy === "usage-desc")
          return (
            (b._count?.projectActivities ?? 0) -
              (a._count?.projectActivities ?? 0) ||
            a.name.localeCompare(b.name)
          );
        if (sortBy === "status")
          return (
            Number(b.isActive) - Number(a.isActive) ||
            a.name.localeCompare(b.name)
          );
        return a.name.localeCompare(b.name);
      });
  }, [tasks, search, statusFilter, billingFilter, scopeFilter, sortBy]);

  const hasActiveFilters =
    search ||
    statusFilter !== "ALL" ||
    billingFilter !== "ALL" ||
    scopeFilter !== "ALL";

  /* Actions */
  const resetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setBillingFilter("ALL");
    setScopeFilter("ALL");
    setSortBy("name-asc");
  };

  const openForm = (task?: EnrichedTaskOption) => {
    setEditingId(task?.id ?? null);
    reset(
      task
        ? {
            id: task.id,
            name: task.name,
            description: task.description ?? "",
            billingType: task.billingType,
            isDefault: task.isDefault,
            isActive: task.isActive,
          }
        : emptyTask
    );
    setFormError("");
    setIsFormOpen(true);
  };

  const runAction = (
    action: () => Promise<ActionResult>,
    message: string
  ) => {
    setBanner(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          setBanner({ type: "error", text: result.error });
          return;
        }
        setBanner({ type: "success", text: result.message ?? message });
        router.refresh();
      } catch {
        setBanner({
          type: "error",
          text: "Unable to reach the server. Please try again.",
        });
      }
    });
  };

  const submit = handleSubmit((value) => {
    if (isDuplicateName) {
      setFormError("A task with this name already exists.");
      return;
    }
    setFormError("");
    startTransition(async () => {
      try {
        const result = await upsertTask(value);
        if (!result.success) {
          setFormError(result.error);
          return;
        }
        setBanner({
          type: "success",
          text: editingId
            ? "Task updated across linked projects."
            : "Task added to the catalog.",
        });
        setIsFormOpen(false);
        reset(emptyTask);
        setEditingId(null);
        router.refresh();
      } catch {
        setFormError("Unable to reach the server. Please try again.");
      }
    });
  });

  const confirmRemoval = () => {
    if (!deletingTask) return;
    const taskId = deletingTask.id;
    setDeleteError("");
    startTransition(async () => {
      try {
        const result = await deleteTaskOrDeactivate(taskId);
        if (!result.success) {
          setDeleteError(result.error);
          return;
        }
        setBanner({ type: "success", text: result.message });
        setDeletingTask(null);
        router.refresh();
      } catch {
        setDeleteError("Unable to remove the task. Please try again.");
      }
    });
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      [
        "Task ID",
        "Task Name",
        "Billing Type",
        "Default for Projects",
        "Status",
        "Linked Projects Count",
        "Description",
      ],
      ...filteredTasks.map((task) => [
        task.id,
        task.name,
        task.billingType,
        task.isDefault ? "Yes" : "No",
        task.isActive ? "Active" : "Inactive",
        task._count?.projectActivities ?? 0,
        task.description ?? "",
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(
        [
          "\uFEFF",
          rows.map((row) => row.map(csvCell).join(",")).join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" }
      )
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `workpilot_task_catalog_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="min-w-0 space-y-6 text-foreground">
      {/* ─── Page header / Workspace Bar ─── */}
      {hideHeader ? (
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
              Standardized Task Repository
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Search, filter, manage billing classifications, and inspect project assignments.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              disabled={!filteredTasks.length}
              onClick={exportCsv}
              className="gap-1.5"
            >
              <Download className="size-4" />
              Export CSV
            </Button>
            <Button
              disabled={isPending}
              onClick={() => openForm()}
              className="gap-1.5 shadow-sm"
            >
              <Plus className="size-4" />
              Create Task
            </Button>
          </div>
        </div>
      ) : (
        <header className="wp-rise" style={{ animationDelay: "40ms" }}>
          <p className="flex items-center gap-2 font-clock text-[0.62rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            <span className="wp-live-dot size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px] shadow-primary/60" />
            Finance · Tasks
          </p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                  <ListChecks className="size-5" />
                </span>
                Task Catalog
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
                Define reusable work items and billing rules. One task,
                every project.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                disabled={!filteredTasks.length}
                onClick={exportCsv}
                className="gap-1.5"
              >
                <Download className="size-4" />
                Export CSV
              </Button>
              <Button
                disabled={isPending}
                onClick={() => openForm()}
                className="gap-1.5"
              >
                <Plus className="size-4" />
                Create Task
              </Button>
            </div>
          </div>
        </header>
      )}

      {/* ─── Banner ─── */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`wp-rise flex items-center justify-between gap-4 rounded-xl border p-4 text-sm ${
            banner.type === "error"
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {banner.type === "error" ? (
              <X className="size-4 shrink-0" />
            ) : (
              <Check className="size-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Dismiss message"
            onClick={() => setBanner(null)}
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      {/* ─── KPI Summary Cards ─── */}
      <div
        className="wp-rise grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5"
        style={{ animationDelay: "90ms" }}
      >
        <KPICard
          label="Total Tasks"
          value={stats.total}
          accent={ACCENTS.sky}
          icon={<ListChecks className="size-5" />}
          onClick={resetFilters}
        />
        <KPICard
          label="Active"
          value={stats.active}
          accent={ACCENTS.emerald}
          icon={<CircleDot className="size-5" />}
          onClick={() => {
            resetFilters();
            setStatusFilter("ACTIVE");
          }}
        />
        <KPICard
          label="Billable"
          value={stats.billable}
          accent={ACCENTS.amber}
          icon={<TrendingUp className="size-5" />}
          onClick={() => {
            resetFilters();
            setBillingFilter("BILLABLE");
          }}
        />
        <KPICard
          label="Defaults"
          value={stats.defaults}
          accent={ACCENTS.violet}
          icon={<Sparkles className="size-5" />}
          onClick={() => {
            resetFilters();
            setScopeFilter("DEFAULT");
          }}
        />
        <KPICard
          label="Assignments"
          value={stats.assignments}
          accent={ACCENTS.neutral}
          icon={<FolderKanban className="size-5" />}
          onClick={() => {
            resetFilters();
            setSortBy("usage-desc");
          }}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* ─── Search & Filters ─── */}
      <div
        className="wp-rise space-y-3"
        style={{ animationDelay: "140ms" }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search */}
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label="Search tasks"
              type="search"
              placeholder="Search by name or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          {/* Filter toggle (mobile) */}
          <Button
            variant="outline"
            className="gap-1.5 sm:hidden"
            aria-expanded={filtersOpen}
            aria-controls="task-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal className="size-4" />
            Filters
            {hasActiveFilters && (
              <span className="size-1.5 rounded-full bg-primary" />
            )}
          </Button>

          {/* Inline filters (desktop) / expandable (mobile) */}
          <div
            id="task-filters"
            className={`flex flex-wrap items-center gap-2 ${
              filtersOpen ? "flex" : "hidden sm:flex"
            }`}
          >
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "ALL", label: "All statuses" },
                { value: "ACTIVE", label: "Active" },
                { value: "INACTIVE", label: "Inactive" },
              ]}
            />
            <FilterSelect
              label="Billing"
              value={billingFilter}
              onChange={setBillingFilter}
              options={[
                { value: "ALL", label: "All billing" },
                { value: "BILLABLE", label: "Billable" },
                { value: "NON_BILLABLE", label: "Non-billable" },
              ]}
            />
            <FilterSelect
              label="Scope"
              value={scopeFilter}
              onChange={setScopeFilter}
              options={[
                { value: "ALL", label: "All scopes" },
                { value: "DEFAULT", label: "Default tasks" },
                { value: "CUSTOM", label: "Non-default" },
              ]}
            />
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="gap-1 text-muted-foreground"
              >
                <X className="size-3" />
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Results header */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <p role="status">
            <span className="font-medium tabular-nums text-foreground">
              {filteredTasks.length}
            </span>{" "}
            {filteredTasks.length === 1 ? "task" : "tasks"}
            {filteredTasks.length !== tasks.length && (
              <span> of {tasks.length}</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: "name-asc", label: "Name A–Z" },
                { value: "name-desc", label: "Name Z–A" },
                { value: "usage-desc", label: "Most used" },
                { value: "status", label: "Status" },
              ]}
            />
            <div className="flex rounded-lg border border-border bg-card p-0.5">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon-sm"
                aria-label="Card view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="size-3.5" />
              </Button>
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="icon-sm"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
              >
                <TableIcon className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Task Results ─── */}
      <section
        aria-label="Task results"
        className="wp-rise"
        style={{ animationDelay: "190ms" }}
      >
        {filteredTasks.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center shadow-sm">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ListChecks className="size-6 text-muted-foreground" />
            </span>
            <h2 className="mt-5 font-display text-lg font-bold text-foreground">
              {tasks.length
                ? "No matching tasks"
                : "Your reusable work starts here"}
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              {tasks.length
                ? "Try another search or adjust your filters."
                : "Create a task once, then assign it to any project."}
            </p>
            <Button
              variant="outline"
              className="mt-6 gap-1.5"
              onClick={tasks.length ? resetFilters : () => openForm()}
            >
              {tasks.length ? (
                <>
                  <Filter className="size-3.5" />
                  Clear Filters
                </>
              ) : (
                <>
                  <Plus className="size-3.5" />
                  Create Task
                </>
              )}
            </Button>
          </div>
        ) : viewMode === "table" ? (
          /* ─── Table view ─── */
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Task</TableHead>
                  <TableHead>Billing & Status</TableHead>
                  <TableHead className="text-right">Projects</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTasks.map((task) => (
                  <TableRow
                    key={task.id}
                    className="group transition-colors hover:bg-muted/50"
                  >
                    <TableCell className="min-w-48 whitespace-normal">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 size-2 shrink-0 rounded-full ${
                            task.isActive
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/50"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-foreground">
                            {task.name}
                          </div>
                          {task.description && (
                            <p className="mt-0.5 max-w-md break-words text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <TaskBadges task={task} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`View projects for ${task.name}`}
                        onClick={() => setViewingTaskProjects(task)}
                        className="gap-1.5"
                      >
                        <FolderKanban className="size-3.5" />
                        {task._count?.projectActivities ?? 0}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <TaskActions
                        task={task}
                        isPending={isPending}
                        openForm={openForm}
                        setViewingTaskProjects={setViewingTaskProjects}
                        setDeletingTask={setDeletingTask}
                        setDeleteError={setDeleteError}
                        runAction={runAction}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          /* ─── Grid / card view ─── */
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTasks.map((task) => (
              <article
                key={task.id}
                className="group flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/30 hover:shadow-md"
              >
                {/* Card heading */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                        task.isActive
                          ? "bg-emerald-500 shadow-[0_0_6px_1px] shadow-emerald-500/40"
                          : "bg-muted-foreground/40"
                      }`}
                    />
                    <h2 className="font-display text-base font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">
                      {task.name}
                    </h2>
                  </div>
                  <Badge
                    variant={task.isActive ? "default" : "outline"}
                    className="shrink-0"
                  >
                    {task.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                {/* Description */}
                <p className="mt-3 min-h-[40px] text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                  {task.description || "No description added."}
                </p>

                {/* Metadata */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <MetadataCell
                    label="Timesheet billing"
                    value={
                      task.billingType === "BILLABLE"
                        ? "Billable"
                        : "Non-billable"
                    }
                    accent={
                      task.billingType === "BILLABLE"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }
                  />
                  <MetadataCell
                    label="Project default"
                    value={task.isDefault ? "Included" : "Not included"}
                    accent={
                      task.isDefault
                        ? "text-violet-600 dark:text-violet-400"
                        : "text-muted-foreground"
                    }
                  />
                </div>

                {/* Card footer */}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4 mt-5">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View projects for ${task.name}`}
                    onClick={() => setViewingTaskProjects(task)}
                    className="-ml-2 gap-1.5"
                  >
                    <FolderKanban className="size-3.5" />
                    <span className="tabular-nums">
                      {task._count?.projectActivities ?? 0}
                    </span>{" "}
                    {(task._count?.projectActivities ?? 0) === 1
                      ? "project"
                      : "projects"}
                  </Button>
                  <TaskActions
                    task={task}
                    isPending={isPending}
                    openForm={openForm}
                    setViewingTaskProjects={setViewingTaskProjects}
                    setDeletingTask={setDeletingTask}
                    setDeleteError={setDeleteError}
                    runAction={runAction}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ─── Contextual note ─── */}
      <footer className="wp-rise max-w-3xl rounded-xl border border-border bg-muted/30 px-5 py-4 text-xs leading-relaxed text-muted-foreground" style={{ animationDelay: "240ms" }}>
        <p>
          <strong className="font-medium text-foreground">
            Shared tasks, consistent billing.
          </strong>{" "}
          Task billing types apply to editable timesheets. Submitted entries
          keep their saved type.
        </p>
        <p className="mt-1">
          Default tasks are included only when a new project opts in.
        </p>
      </footer>

      {/* ================================================================ */}
      {/*  Dialogs                                                         */}
      {/* ================================================================ */}

      {/* ─── Create / Edit ─── */}
      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          if (!isPending) setIsFormOpen(open);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
          showCloseButton={!isPending}
        >
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit task" : "Create task"}
            </DialogTitle>
            <DialogDescription>
              Define a reusable task and the billing type enforced in
              timesheets.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <fieldset disabled={isPending} className="space-y-5">
              {/* Name */}
              <div>
                <label htmlFor="task-name" className={FIELD_LABEL}>
                  Task name
                </label>
                <input
                  id="task-name"
                  {...register("name")}
                  maxLength={120}
                  className={INPUT_CLASS}
                  aria-invalid={!!errors.name || isDuplicateName}
                  aria-describedby="task-name-feedback"
                  placeholder="e.g. Development, Code Review, QA Testing"
                />
                <p
                  id="task-name-feedback"
                  className="mt-1 text-xs text-destructive"
                >
                  {errors.name?.message ??
                    (isDuplicateName
                      ? "A task with this name already exists."
                      : "")}
                </p>
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="task-description"
                  className={FIELD_LABEL}
                >
                  Description{" "}
                  <span className="font-normal normal-case tracking-normal text-muted-foreground/70">
                    (optional)
                  </span>
                </label>
                <textarea
                  id="task-description"
                  {...register("description")}
                  maxLength={1000}
                  rows={3}
                  className={`${INPUT_CLASS} min-h-[80px] resize-y`}
                  placeholder="What does this task involve?"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.description.message}
                  </p>
                )}
              </div>

              {/* Billing type */}
              <div>
                <label
                  htmlFor="task-billing-type"
                  className={FIELD_LABEL}
                >
                  Billing type
                </label>
                <select
                  id="task-billing-type"
                  {...register("billingType")}
                  className={INPUT_CLASS}
                >
                  <option value="BILLABLE">Billable</option>
                  <option value="NON_BILLABLE">Non-billable</option>
                </select>
                {errors.billingType && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.billingType.message}
                  </p>
                )}
              </div>

              {/* Checkbox: Default */}
              <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3.5 text-sm transition hover:bg-muted/50">
                <input
                  type="checkbox"
                  {...register("isDefault")}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <span className="font-medium text-foreground">
                    Default task
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Included when a new project opts into default tasks.
                  </span>
                </span>
              </label>

              {/* Checkbox: Active */}
              <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3.5 text-sm transition hover:bg-muted/50">
                <input
                  type="checkbox"
                  {...register("isActive")}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <span className="font-medium text-foreground">
                    Active
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Inactive tasks cannot be assigned or used for new time
                    entries.
                  </span>
                </span>
              </label>
            </fieldset>

            {editingId && (
              <p className="text-xs text-muted-foreground">
                Changes apply across linked projects. Submitted timesheets
                keep their saved billing type; default changes affect new
                projects only.
              </p>
            )}

            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending || isDuplicateName}
                className="gap-1.5"
              >
                {isPending && (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                )}
                {isPending
                  ? "Saving…"
                  : editingId
                    ? "Save task"
                    : "Create task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Linked projects ─── */}
      <Dialog
        open={!!viewingTaskProjects}
        onOpenChange={(open) => {
          if (!open) setViewingTaskProjects(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Linked projects</DialogTitle>
            <DialogDescription>
              Project assignments for {viewingTaskProjects?.name}.
            </DialogDescription>
          </DialogHeader>
          {viewingTaskProjects?.projectActivities?.length ? (
            <ul className="divide-y divide-border">
              {viewingTaskProjects.projectActivities.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {assignment.project.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {assignment.project.projectCode} ·{" "}
                      {assignment.project.status}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/dashboard/finance/projects">
                      Inspect
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center py-8 text-sm text-muted-foreground">
              <FolderKanban className="mb-2 size-8 text-muted-foreground/40" />
              No linked projects.
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setViewingTaskProjects(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete confirmation ─── */}
      <Dialog
        open={!!deletingTask}
        onOpenChange={(open) => {
          if (!isPending && !open) setDeletingTask(null);
        }}
      >
        <DialogContent showCloseButton={!isPending}>
          <DialogHeader>
            <DialogTitle>Remove task</DialogTitle>
            <DialogDescription>
              Remove {deletingTask?.name} from the catalog.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {(deletingTask?._count?.projectActivities ?? 0) > 0
              ? "This task has project assignments. It will be deactivated to preserve existing records."
              : "Tasks without project assignments are permanently deleted. If assignments have been added, the task will be deactivated instead."}
          </p>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isPending}
              onClick={() => setDeletingTask(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={confirmRemoval}
              className="gap-1.5"
            >
              {isPending && (
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              )}
              {isPending
                ? "Removing…"
                : (deletingTask?._count?.projectActivities ?? 0) > 0
                  ? "Deactivate task"
                  : "Delete task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ================================================================== */
/*  Sub-components                                                     */
/* ================================================================== */

function KPICard({
  label,
  value,
  accent,
  icon,
  onClick,
  className = "",
}: {
  label: string;
  value: number;
  accent: string;
  icon: React.ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${className}`}
    >
      <div className="min-w-0">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span className="mt-1.5 block font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
          {value}
        </span>
      </div>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${accent}`}
      >
        {icon}
      </span>
    </button>
  );
}

function MetadataCell({
  label,
  value,
  accent = "text-foreground",
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className={`mt-1 text-sm font-semibold ${accent}`}>{value}</dd>
    </div>
  );
}

function TaskBadges({ task }: { task: EnrichedTaskOption }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant="secondary">
        {task.billingType === "BILLABLE" ? "Billable" : "Non-billable"}
      </Badge>
      <Badge variant={task.isActive ? "default" : "outline"}>
        {task.isActive ? "Active" : "Inactive"}
      </Badge>
      {task.isDefault && <Badge variant="outline">Default</Badge>}
    </div>
  );
}

function TaskActions({
  task,
  isPending,
  openForm,
  setViewingTaskProjects,
  setDeletingTask,
  setDeleteError,
  runAction,
}: {
  task: EnrichedTaskOption;
  isPending: boolean;
  openForm: (task: EnrichedTaskOption) => void;
  setViewingTaskProjects: (task: EnrichedTaskOption) => void;
  setDeletingTask: (task: EnrichedTaskOption) => void;
  setDeleteError: (error: string) => void;
  runAction: (
    action: () => Promise<ActionResult>,
    message: string
  ) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={() => openForm(task)}
        aria-label={`Edit ${task.name}`}
        className="gap-1"
      >
        <Edit2 className="size-3.5" />
        Edit
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={isPending}
            aria-label={`Actions for ${task.name}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => setViewingTaskProjects(task)}
          >
            View linked projects
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              runAction(
                () => toggleTaskActive(task.id),
                "Task status updated."
              )
            }
          >
            {task.isActive ? "Deactivate" : "Activate"}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              runAction(
                () => toggleTaskDefault(task.id),
                "Default setting updated."
              )
            }
          >
            {task.isDefault
              ? "Remove from defaults"
              : "Make default"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => {
              setDeleteError("");
              setDeletingTask(task);
            }}
          >
            Remove task
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      aria-label={`Filter by ${label}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 min-w-0 max-w-full rounded-lg border border-input bg-card px-2.5 pr-7 text-xs text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
