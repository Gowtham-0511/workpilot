"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { createProjectActivity } from "@/actions/dm";
import { Button } from "@/components/ui/button";
import type { TaskOption } from "@/lib/tasks/rules";

const schema = z.object({ taskId: z.string().min(1, "Select a task.") });
export default function AddProjectActivityButton({ projectId, tasks }: { projectId: string; tasks: TaskOption[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { taskId: "" } });
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Assign task</Button>;
  return <form className="flex max-w-md flex-wrap items-center gap-2" onSubmit={handleSubmit((value) => {
    setError("");
    startTransition(async () => {
      try {
        const result = await createProjectActivity({ projectId, taskId: value.taskId });
        if (!result.success) { setError(result.error ?? "Unable to assign task."); return; }
        reset(); setOpen(false); router.refresh();
      } catch { setError("Unable to reach the server. Try again."); }
    });
  })}>
    <label htmlFor={`project-task-${projectId}`} className="sr-only">Reusable task</label>
    <select id={`project-task-${projectId}`} {...register("taskId")} disabled={pending} className="min-w-0 max-w-full rounded-lg border border-input bg-background p-2 text-sm focus-visible:ring-2 focus-visible:ring-ring">
      <option value="">Select a reusable task</option>{tasks.map((task) => <option key={task.id} value={task.id}>{task.name}</option>)}
    </select>
    <Button type="submit" disabled={pending || tasks.length === 0}>{pending ? "Assigning…" : "Assign"}</Button>
    <Button type="button" variant="ghost" disabled={pending} onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
    {tasks.length === 0 && <p className="w-full text-sm text-muted-foreground">No active tasks. Ask Finance to add tasks to the catalog.</p>}
    {(error || errors.taskId) && <p role="alert" className="w-full text-sm text-destructive">{error || errors.taskId?.message}</p>}
  </form>;
}
