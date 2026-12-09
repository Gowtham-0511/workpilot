import { z } from "zod";
import type { CustomFieldsFormInput } from "../custom-fields";
import { PROJECT_STATUSES, type ProjectFormInput } from "./rules";

export const PROJECT_DRAFT_STORAGE_KEY = "workpilot:project-form-draft:v1";

const draftCustomFieldItemSchema = z.object({
  type: z.enum(["text", "date"]).default("text"),
  name: z.string().default(""),
  value: z.string().default(""),
});

const draftProjectValuesSchema = z.object({
  id: z.string().optional(),
  approvalWorkflowId: z.string().default(""),
  projectCode: z.string().default(""),
  name: z.string().default(""),
  description: z.string().default(""),
  clientId: z.string().default(""),
  offshoreLeadId: z.string().nullable().default(null),
  onsiteLeadId: z.string().nullable().default(null),
  projectManagerId: z.string().default(""),
  deliveryManagerId: z.string().default(""),
  billingModelId: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  status: z.enum(PROJECT_STATUSES).default("ACTIVE"),
  isActive: z.boolean().default(true),
  taskIds: z.array(z.string()).default([]),
  includeDefaultTasks: z.boolean().default(true),
});

const projectDraftSchema = z.object({
  editProjectId: z.string().nullable(),
  values: draftProjectValuesSchema,
  customFields: z.array(draftCustomFieldItemSchema).default([]),
  savedAt: z.string(),
});

export interface ProjectDraftPayload {
  editProjectId: string | null;
  values: ProjectFormInput;
  customFields: CustomFieldsFormInput["customFields"];
  savedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveSessionStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Serializes an in-progress Create/Edit project draft to JSON for sessionStorage persistence.
 */
export function serializeProjectDraft(draft: ProjectDraftPayload): string {
  return JSON.stringify(draft);
}

/**
 * Safely parses a stored project draft string, returning null when missing or malformed.
 */
export function parseProjectDraft(raw: string | null): ProjectDraftPayload | null {
  if (!raw) return null;
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = projectDraftSchema.safeParse(parsedJson);
    if (!result.success) return null;
    return result.data;
  } catch {
    return null;
  }
}

/**
 * Writes the current project draft to sessionStorage without throwing if storage is unavailable.
 */
export function saveProjectDraft(
  draft: ProjectDraftPayload,
  storage?: StorageLike
): boolean {
  const target = resolveSessionStorage(storage);
  if (!target) return false;
  try {
    target.setItem(PROJECT_DRAFT_STORAGE_KEY, serializeProjectDraft(draft));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the persisted project draft from sessionStorage, optionally filtered by project mode
 * (`null` for Create New Project, or a project ID for Edit Project).
 */
export function readProjectDraft(
  expectedEditProjectId?: string | null,
  storage?: StorageLike
): ProjectDraftPayload | null {
  const target = resolveSessionStorage(storage);
  if (!target) return null;
  try {
    const draft = parseProjectDraft(target.getItem(PROJECT_DRAFT_STORAGE_KEY));
    if (!draft) return null;
    if (
      expectedEditProjectId !== undefined &&
      draft.editProjectId !== expectedEditProjectId
    ) {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

/**
 * Clears any saved project draft from sessionStorage.
 */
export function clearProjectDraft(storage?: StorageLike): void {
  const target = resolveSessionStorage(storage);
  if (!target) return;
  try {
    target.removeItem(PROJECT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors when cleaning up drafts.
  }
}
