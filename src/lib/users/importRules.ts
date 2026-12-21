import { z } from "zod";
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from "./rules";

/** Column headers of the employee import file, in template order. */
export const IMPORT_HEADERS = [
  "Employee Code",
  "First Name",
  "Last Name",
  "Display Name",
  "Email",
  "Phone",
  "Employment Type",
  "Status",
  "Joining Date",
  "Country Code",
  "Department",
  "Designation Name",
] as const;

/** Older files used "Department Code"; both are read. */
const HEADER_ALIASES: Record<string, (typeof IMPORT_HEADERS)[number]> = {
  "department code": "Department",
  departmentcode: "Department",
  "department name": "Department",
};

const headerKey = (header: string) => header.replace(/^\uFEFF/, "").trim().toLowerCase();

/**
 * Parses CSV text into rows of cells. Handles quoted cells containing commas,
 * doubled quotes, CRLF line endings and the byte-order mark Excel writes.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.map((cells) => cells.map((value) => value.trim())).filter((cells) => cells.some(Boolean));
}

export type ImportRow = Partial<Record<(typeof IMPORT_HEADERS)[number], string>>;

/** Turns parsed CSV into objects keyed by the template headers (case-insensitive). */
export function rowsFromCsv(text: string): { rows: ImportRow[]; missingHeaders: string[] } {
  const [headerRow, ...body] = parseCsv(text);
  if (!headerRow) return { rows: [], missingHeaders: [...IMPORT_HEADERS] };
  const known = new Map(IMPORT_HEADERS.map((header) => [header.toLowerCase(), header]));
  const columns = headerRow.map((header) => {
    const key = headerKey(header);
    return known.get(key) ?? HEADER_ALIASES[key] ?? null;
  });
  const required = IMPORT_HEADERS.filter((header) => header !== "Phone" && header !== "Display Name");
  const missingHeaders = required.filter((header) => !columns.includes(header));
  const rows = body.map((cells) => {
    const row: ImportRow = {};
    columns.forEach((column, index) => { if (column) row[column] = cells[index] ?? ""; });
    return row;
  });
  return { rows, missingHeaders };
}

const enumKey = (value: string) => value.trim().toUpperCase().replace(/[\s-]+/g, "_");

/** Accepts YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY and returns YYYY-MM-DD, or null. */
export function normalizeImportDate(value: string): string | null {
  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  const parts = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : null;
  if (!parts) return null;
  const [year, month, day] = parts;
  const key = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(key) ? key : null;
}

export const importRowSchema = z
  .object({
    "Employee Code": z.string().trim().min(2, "Employee Code must be at least 2 characters").max(50).toUpperCase(),
    "First Name": z.string().trim().min(1, "First Name is required").max(100),
    "Last Name": z.string().trim().min(1, "Last Name is required").max(100),
    "Display Name": z.string().trim().max(150).optional(),
    Email: z.string().trim().toLowerCase().pipe(z.email("Email is not a valid address")),
    Phone: z.string().trim().max(30).optional(),
    "Employment Type": z
      .string()
      .optional()
      .transform((value) => enumKey(value || "FULL_TIME"))
      .pipe(z.enum(EMPLOYMENT_TYPES, { error: "Employment Type must be Full Time, Part Time, Contract or Intern" })),
    Status: z
      .string()
      .optional()
      .transform((value) => enumKey(value || "ACTIVE"))
      .pipe(z.enum(EMPLOYEE_STATUSES, { error: "Status must be Active, Inactive, Terminated or On Leave" })),
    "Joining Date": z
      .string({ error: "Joining Date is required" })
      .transform((value, context) => {
        const date = normalizeImportDate(value);
        if (!date) context.addIssue({ code: "custom", message: "Joining Date must be a real date as YYYY-MM-DD or DD-MM-YYYY" });
        return date ?? "";
      }),
    "Country Code": z.string().trim().min(2, "Country Code is required").toUpperCase(),
    Department: z.string().trim().min(1, "Department is required"),
    "Designation Name": z.string().trim().min(1, "Designation Name is required"),
  })
  .transform((row) => ({
    employeeCode: row["Employee Code"],
    firstName: row["First Name"],
    lastName: row["Last Name"],
    displayName: row["Display Name"] || `${row["First Name"]} ${row["Last Name"]}`,
    email: row.Email,
    phone: row.Phone || null,
    employmentType: row["Employment Type"],
    status: row.Status,
    joiningDate: row["Joining Date"],
    countryCode: row["Country Code"],
    department: row.Department,
    designationName: row["Designation Name"],
  }));

export type ImportEmployee = z.infer<typeof importRowSchema>;

/** Finds a department by its code or its name, ignoring case and extra spaces (DF_0034). */
export function matchDepartment<T extends { code: string; name: string }>(value: string, departments: readonly T[]): T | null {
  const key = value.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    departments.find((department) => department.code.toLowerCase() === key) ??
    departments.find((department) => department.name.trim().replace(/\s+/g, " ").toLowerCase() === key) ??
    null
  );
}

/** Finds a designation by name, ignoring case and extra spaces. */
export function matchByName<T extends { name: string }>(value: string, items: readonly T[]): T | null {
  const key = value.trim().replace(/\s+/g, " ").toLowerCase();
  return items.find((item) => item.name.trim().replace(/\s+/g, " ").toLowerCase() === key) ?? null;
}

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** The empty import template: the header row only. */
export function importTemplateCsv(): string {
  return `${IMPORT_HEADERS.join(",")}\n`;
}

/** Every value the import accepts for the lookup columns, to copy from (DF_0034). */
export function importReferenceCsv(lookups: {
  departments: readonly { code: string; name: string }[];
  designations: readonly { name: string }[];
  countries: readonly { code: string; name: string }[];
}): string {
  const lines = [
    "List,Value to use,Description",
    ...lookups.departments.map((d) => ["Department", d.code, `${d.name} (the name also works)`]),
    ...lookups.designations.map((d) => ["Designation Name", d.name, ""]),
    ...lookups.countries.map((c) => ["Country Code", c.code, c.name]),
    ...EMPLOYMENT_TYPES.map((t) => ["Employment Type", t, ""]),
    ...EMPLOYEE_STATUSES.map((s) => ["Status", s, ""]),
  ].map((line) => (Array.isArray(line) ? line.map(csvCell).join(",") : line));
  return `${lines.join("\n")}\n`;
}
