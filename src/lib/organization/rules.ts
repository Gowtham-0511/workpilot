import { z } from "zod";

/** Trims and collapses inner whitespace so "  Senior   Developer " is stored as "Senior Developer". */
export function normalizeUnitName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** A required name: at least 2 characters after trimming, and at least one letter (no blank or symbol-only records). */
export function unitName(label: string) {
  return z
    .string()
    .transform(normalizeUnitName)
    .pipe(
      z
        .string()
        .min(2, `${label} must be at least 2 characters`)
        .max(100, `${label} must be 100 characters or fewer`)
        .regex(/\p{L}/u, `${label} must contain letters`),
    );
}

/** An optional description: blank becomes null. */
export const unitDescription = z
  .string()
  .nullish()
  .transform((value) => (value?.trim() ? value.trim() : null))
  .pipe(z.string().max(1000, "Description must be 1,000 characters or fewer").nullable());

export const departmentSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9&._-]{1,19}$/, "Department code must be 2–20 characters with no spaces")),
  name: unitName("Department name"),
  description: unitDescription,
  isActive: z.boolean(),
});

export const designationSchema = z.object({
  name: unitName("Designation name"),
  level: z.number().int("Hierarchy level must be a whole number").min(1, "Hierarchy level must be a positive integer"),
  description: unitDescription,
  isActive: z.boolean(),
});

export const projectRoleSchema = z.object({
  name: unitName("Project role name"),
  description: unitDescription,
  isActive: z.boolean(),
});

export const roleSchema = z.object({
  name: unitName("Role name"),
  description: unitDescription,
  isActive: z.boolean(),
});

/** Message for a name that already exists, ignoring upper/lower case. */
export function duplicateNameMessage(label: string, existingName: string) {
  return `${label} '${existingName}' already exists (names are not case-sensitive).`;
}
