import TaskCatalogClient from "@/components/TaskCatalogClient";
import { requireActionAccess } from "@/lib/auth/actionAuthorization";
import { loadTaskCatalog } from "@/lib/tasks/service";
import { ListChecks } from "lucide-react";

export default async function TasksPage() {
  await requireActionAccess("finance");
  const tasks = await loadTaskCatalog();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
            <ListChecks className="size-5" aria-hidden="true" />
          </span>
          Task Catalog
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Manage reusable tasks and choose the defaults offered when creating projects.
        </p>
      </header>
      <TaskCatalogClient tasks={tasks} />
    </div>
  );
}
