"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { upsertTask } from "@/actions/tasks";
import { taskSchema, type TaskInput, type TaskOption } from "@/lib/tasks/rules";
import { Edit2, ListChecks, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const emptyTask: TaskInput = { name: "", description: "", billingType: "BILLABLE", isDefault: false, isActive: true };
const inputClass = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition";
const fieldLabel = "mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground";

export default function TaskCatalogClient({ tasks }: { tasks: TaskOption[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset, setFocus, formState: { errors } } = useForm<TaskInput>({ resolver: zodResolver(taskSchema), defaultValues: emptyTask });
  const filtered = tasks.filter((task) => task.name.toLowerCase().includes(search.toLowerCase()));
  const submit = handleSubmit((value) => {
    setError(""); setMessage("");
    startTransition(async () => {
      try {
        const result = await upsertTask(value);
        if (!result.success) { setError(result.error); return; }
        setMessage(editingId ? "Task updated across linked projects." : "Task added to the catalog.");
        setEditingId(null); reset(emptyTask); router.refresh();
      } catch { setError("Unable to reach the server. Try again."); }
    });
  });

  return <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
    <section aria-label="Task catalog" className="min-w-0 space-y-6">
      <div className="rounded-2xl border border-border bg-card p-4">
      <div className="relative max-w-sm">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <label htmlFor="task-search" className="sr-only">Search tasks</label>
      <input id="task-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={`${inputClass} pl-10`} placeholder="Search tasks..." />
      </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border p-5">
          <h2 className="text-base font-semibold text-foreground">Reusable Tasks</h2>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{filtered.length} {filtered.length === 1 ? "Task" : "Tasks"}</span>
        </div>
      <ul className="divide-y divide-border">
        {filtered.map((task) => <li key={task.id} className="flex items-start justify-between gap-4 p-5 transition-colors hover:bg-muted/30">
          <div className="min-w-0 break-words"><h3 className="text-sm font-semibold text-foreground">{task.name}</h3>
            {task.description && <p className="mt-1 text-sm text-muted-foreground">{task.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{task.billingType === "BILLABLE" ? "Billable" : "Non-billable"}</span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${task.isActive ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${task.isActive ? "bg-emerald-500" : "bg-muted-foreground"}`} />{task.isActive ? "Active" : "Inactive"}</span>
              {task.isDefault && <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold text-primary">Default</span>}
            </div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 gap-1 text-xs" disabled={pending} aria-label={`Edit ${task.name}`} onClick={() => { setEditingId(task.id); reset({ ...task, description: task.description ?? "" }); setMessage(""); setError(""); setFocus("name"); }}><Edit2 className="size-3" aria-hidden="true" />Edit</Button>
        </li>)}
      </ul>
      {filtered.length === 0 && <div className="px-5 py-14 text-center"><ListChecks aria-hidden="true" className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium text-muted-foreground">{tasks.length ? "No tasks match your search." : "No tasks yet. Add your first reusable task using the form."}</p></div>}
      </div>
    </section>
    <section aria-labelledby="task-form-heading" className="self-start rounded-2xl border border-border bg-card p-5">
      <div className="border-b border-border pb-4">
      <h2 id="task-form-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">{editingId ? <Edit2 className="size-4 text-primary" aria-hidden="true" /> : <Plus className="size-4 text-primary" aria-hidden="true" />}{editingId ? "Edit task" : "Add task"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Define a task once, then use it across projects.</p>
      </div>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <fieldset disabled={pending} className="space-y-4">
          <div>
            <label htmlFor="task-billing-type" className={fieldLabel}>Billing type</label>
            <select id="task-billing-type" {...register("billingType")} className={inputClass} aria-invalid={!!errors.billingType} aria-describedby={errors.billingType ? "task-billing-error" : undefined}>
              <option value="BILLABLE">Billable</option>
              <option value="NON_BILLABLE">Non-billable</option>
            </select>
            {errors.billingType && <p id="task-billing-error" className="mt-1 text-sm text-destructive">{errors.billingType.message}</p>}
          </div>
          <div><label htmlFor="task-name" className={fieldLabel}>Name</label><input id="task-name" {...register("name")} maxLength={120} aria-invalid={!!errors.name} aria-describedby={errors.name ? "task-name-error" : undefined} className={inputClass} />{errors.name && <p id="task-name-error" className="mt-1 text-sm text-destructive">{errors.name.message}</p>}</div>
          <div><label htmlFor="task-description" className={fieldLabel}>Description (optional)</label><textarea id="task-description" {...register("description")} maxLength={1000} rows={3} className={inputClass} />{errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}</div>
          <label className="flex cursor-pointer items-start gap-3 text-sm font-medium"><input type="checkbox" {...register("isDefault")} className="mt-0.5 size-4 shrink-0 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /><span>Default task<span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">Included when a new project opts into default tasks.</span></span></label>
          <label className="flex cursor-pointer items-start gap-3 text-sm font-medium"><input type="checkbox" {...register("isActive")} className="mt-0.5 size-4 shrink-0 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /><span>Active<span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">Inactive tasks cannot be newly assigned or used for new time entries.</span></span></label>
        </fieldset>
        {editingId && <p className="text-xs text-muted-foreground">Changes apply to all linked projects. Billing type is enforced for editable timesheets; submitted records keep their saved type. Default changes affect future projects only.</p>}
        {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4"><Button type="submit" size="lg" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : editingId ? <Edit2 className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}{pending ? "Saving…" : editingId ? "Save task" : "Add task"}</Button>{editingId && <Button type="button" variant="outline" disabled={pending} onClick={() => { setEditingId(null); reset(emptyTask); setError(""); }}>Cancel</Button>}</div>
      </form>
    </section>
  </div>;
}
