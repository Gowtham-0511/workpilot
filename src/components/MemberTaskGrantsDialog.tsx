"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { AlertCircle, ListPlus, Loader2, Search } from "lucide-react";
import { getMemberTaskGrants, setMemberTaskGrants } from "../actions/task-grants";
import type { MemberTaskGrants, MemberTaskOption } from "../lib/tasks/grantRepository";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface Props {
  allocationId: string | null;
  memberName: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

interface GrantForm {
  taskIds: string[];
}

function BillingBadge({ billingType }: { billingType: MemberTaskOption["billingType"] }) {
  return (
    <Badge variant="outline" className="text-[10px] font-medium">
      {billingType === "BILLABLE" ? "Billable" : "Non-billable"}
    </Badge>
  );
}

function ProjectTaskList({ tasks }: { tasks: MemberTaskOption[] }) {
  if (tasks.length === 0) {
    return <p className="text-xs text-muted-foreground">This project has no tasks for the whole team yet.</p>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tasks the whole project team has">
      {tasks.map((task) => (
        <li key={task.id} className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
          {task.name}
        </li>
      ))}
    </ul>
  );
}

interface LoadedGrants {
  allocationId: string;
  data: MemberTaskGrants | null;
  error: string | null;
}

/** Loads grants for the open allocation; results for a previous allocation are ignored. */
function useMemberGrants(allocationId: string | null) {
  const [loaded, setLoaded] = useState<LoadedGrants | null>(null);
  useEffect(() => {
    if (!allocationId) return;
    let cancelled = false;
    getMemberTaskGrants({ allocationId }).then((res) => {
      if (cancelled) return;
      setLoaded(res.success ? { allocationId, data: res.data, error: null } : { allocationId, data: null, error: res.error });
    });
    return () => {
      cancelled = true;
    };
  }, [allocationId]);
  const current = loaded && loaded.allocationId === allocationId ? loaded : null;
  return { data: current?.data ?? null, error: current?.error ?? null };
}

export default function MemberTaskGrantsDialog({ allocationId, memberName, onClose, onSaved }: Props) {
  const router = useRouter();
  const { data, error: loadError } = useMemberGrants(allocationId);
  const [query, setQuery] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { control, setValue, reset } = useForm<GrantForm>({ defaultValues: { taskIds: [] } });
  const selected = useWatch({ control, name: "taskIds" });

  useEffect(() => {
    if (data) reset({ taskIds: data.grantedTaskIds });
  }, [data, reset]);

  const grantable = useMemo(() => {
    if (!data) return [];
    const onProject = new Set(data.projectTasks.map((task) => task.id));
    const needle = query.trim().toLowerCase();
    return data.catalog.filter((task) => !onProject.has(task.id) && (!needle || task.name.toLowerCase().includes(needle)));
  }, [data, query]);

  function toggle(taskId: string, checked: boolean) {
    const next = checked ? [...selected, taskId] : selected.filter((id) => id !== taskId);
    setValue("taskIds", next, { shouldDirty: true });
  }

  function handleSave() {
    if (!allocationId) return;
    setSaveError(null);
    startTransition(async () => {
      const res = await setMemberTaskGrants({ allocationId, taskIds: selected });
      if (!res.success) {
        setSaveError(res.error);
        return;
      }
      const count = res.data.grantedTaskIds.length;
      onSaved(`${memberName} now has ${count} extra task${count === 1 ? "" : "s"} on this project.`);
      router.refresh();
    });
  }

  return (
    <Dialog open={Boolean(allocationId)} onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg overflow-y-auto overflow-x-hidden p-6">
        <DialogHeader className="text-left space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ListPlus className="size-5" />
            </div>
            <DialogTitle className="text-base font-bold text-foreground">Extra tasks for {memberName}</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {memberName} always gets the project&apos;s tasks. Tick any other tasks only {memberName} should be able to log time against on {data?.projectName || "this project"}.
          </DialogDescription>
        </DialogHeader>

        {loadError ? (
          <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" /> {loadError}
          </p>
        ) : !data ? (
          <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" /> Loading tasks…
          </div>
        ) : (
          <div className="space-y-4">
            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Project tasks (everyone)</h3>
              <ProjectTaskList tasks={data.projectTasks} />
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Extra tasks ({selected.length} selected)
                </h3>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="h-8 pl-8 text-xs" />
              </div>
              {grantable.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  {query ? "No tasks match your search." : "Every active task is already on this project."}
                </p>
              ) : (
                <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {grantable.map((task) => {
                    const id = `grant-${task.id}`;
                    return (
                      <li key={task.id}>
                        <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/50">
                          <Checkbox id={id} checked={selected.includes(task.id)} disabled={isPending} onCheckedChange={(checked) => toggle(task.id, checked === true)} />
                          <span className="flex-1 text-foreground">{task.name}</span>
                          <BillingBadge billingType={task.billingType} />
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {saveError && (
              <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                <AlertCircle className="size-4 shrink-0" /> {saveError}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="mx-0 mb-0 mt-4 p-0 bg-transparent border-t border-border pt-4 w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="ghost" disabled={isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={isPending || !data} onClick={handleSave}>
            {isPending ? "Saving…" : "Save tasks"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
