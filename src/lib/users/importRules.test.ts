import assert from "node:assert/strict";
import test from "node:test";
import {
  importReferenceCsv,
  importRowSchema,
  matchDepartment,
  normalizeImportDate,
  parseCsv,
  rowsFromCsv,
} from "./importRules";

const header = "Employee Code,First Name,Last Name,Display Name,Email,Phone,Employment Type,Status,Joining Date,Country Code,Department Code,Designation Name";

test("reads Excel CSV files: byte-order mark, CRLF and quoted commas (DF_0037)", () => {
  const text = `\uFEFF${header}\r\nE001,Asha,"Rao, Jr",Asha Rao,asha@example.com,,Full Time,Active,16-12-2026,IN,eng,Software Engineer\r\n`;
  const { rows, missingHeaders } = rowsFromCsv(text);
  assert.deepEqual(missingHeaders, []);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]["Last Name"], "Rao, Jr");
  assert.equal(rows[0].Department, "eng");
  const parsed = importRowSchema.parse(rows[0]);
  assert.equal(parsed.employmentType, "FULL_TIME");
  assert.equal(parsed.status, "ACTIVE");
  assert.equal(parsed.joiningDate, "2026-12-16");
});

test("doubled quotes inside a quoted cell", () => {
  assert.deepEqual(parseCsv('a,"say ""hi"""\n'), [["a", 'say "hi"']]);
});

test("reports missing headers instead of failing every row", () => {
  assert.deepEqual(rowsFromCsv("Employee Code,Email\nE1,a@b.com").missingHeaders.includes("Department"), true);
});

test("dates must be real calendar dates", () => {
  assert.equal(normalizeImportDate("2026-02-30"), null);
  assert.equal(normalizeImportDate("31/12/2026"), "2026-12-31");
  assert.equal(normalizeImportDate("12/31/2026"), null);
});

test("clear messages for bad employment type, status and email", () => {
  const base = { "Employee Code": "E1", "First Name": "A", "Last Name": "B", Email: "a@b.com", "Joining Date": "2026-01-01", "Country Code": "IN", Department: "ENG", "Designation Name": "Dev" };
  assert.match(importRowSchema.safeParse({ ...base, "Employment Type": "Freelance" }).error?.issues[0]?.message ?? "", /Employment Type must be/);
  assert.match(importRowSchema.safeParse({ ...base, Status: "Away" }).error?.issues[0]?.message ?? "", /Status must be/);
  assert.match(importRowSchema.safeParse({ ...base, Email: "nope" }).error?.issues[0]?.message ?? "", /Email/);
  assert.equal(importRowSchema.parse({ ...base, "Employment Type": "intern" }).employmentType, "INTERN");
});

test("department matches by code or by name, any case (DF_0034)", () => {
  const departments = [{ code: "ENG", name: "Engineering" }, { code: "HR", name: "Human Resources" }];
  assert.equal(matchDepartment("eng", departments)?.code, "ENG");
  assert.equal(matchDepartment(" human  resources ", departments)?.code, "HR");
  assert.equal(matchDepartment("Finance", departments), null);
});

test("reference list names every valid department", () => {
  const csv = importReferenceCsv({ departments: [{ code: "ENG", name: "Engineering, Core" }], designations: [{ name: "Dev" }], countries: [{ code: "IN", name: "India" }] });
  assert.match(csv, /Department,ENG,"Engineering, Core \(the name also works\)"/);
  assert.match(csv, /Employment Type,INTERN/);
});
