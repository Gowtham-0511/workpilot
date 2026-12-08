import assert from "node:assert/strict";
import test from "node:test";
import {
  DUPLICATE_PROJECT_NAME_MESSAGE,
  END_DATE_BEFORE_START_DATE_MESSAGE,
  findDuplicateProjectByName,
  isEndDateOnOrAfterStartDate,
  normalizeProjectName,
  projectFormSchema,
  projectNameKey,
} from "./rules";

const baseProject = {
  projectCode: "PRJ-TEST",
  name: "Test Project",
  clientId: "client-1",
  billingModelId: "bm-1",
  startDate: "2026-12-10",
  status: "ACTIVE" as const,
  isActive: true,
};

test("isEndDateOnOrAfterStartDate permits empty end date, same day, and later end dates", () => {
  assert.equal(isEndDateOnOrAfterStartDate("2026-12-10", ""), true);
  assert.equal(isEndDateOnOrAfterStartDate("2026-12-10", null), true);
  assert.equal(isEndDateOnOrAfterStartDate("2026-12-10", "2026-12-10"), true);
  assert.equal(isEndDateOnOrAfterStartDate("2026-12-10", "2026-12-15"), true);
  assert.equal(isEndDateOnOrAfterStartDate("2026-12-10", "2026-12-09"), false);
});

test("projectFormSchema blocks startDate > endDate on both Create and Edit", () => {
  // Create: endDate before startDate
  const createInvalid = projectFormSchema.safeParse({
    ...baseProject,
    endDate: "2026-12-09",
  });
  assert.equal(createInvalid.success, false);
  if (!createInvalid.success) {
    assert.equal(
      createInvalid.error.issues[0]?.message,
      END_DATE_BEFORE_START_DATE_MESSAGE
    );
    assert.deepEqual(createInvalid.error.issues[0]?.path, ["endDate"]);
  }

  // Edit: endDate before startDate
  const editInvalid = projectFormSchema.safeParse({
    ...baseProject,
    id: "proj-123",
    endDate: "2026-12-01",
  });
  assert.equal(editInvalid.success, false);
  if (!editInvalid.success) {
    assert.equal(
      editInvalid.error.issues[0]?.message,
      END_DATE_BEFORE_START_DATE_MESSAGE
    );
  }

  // Create & Edit valid: same day, later day, or empty
  assert.equal(
    projectFormSchema.safeParse({ ...baseProject, endDate: "2026-12-10" }).success,
    true
  );
  assert.equal(
    projectFormSchema.safeParse({ ...baseProject, id: "proj-123", endDate: "2026-12-20" }).success,
    true
  );
  assert.equal(
    projectFormSchema.safeParse({ ...baseProject, endDate: "" }).success,
    true
  );
});

test("projectNameKey normalizes casing, surrounding whitespace, repeated whitespace, and NFKC", () => {
  assert.equal(normalizeProjectName("  Alpha   Beta  "), "Alpha Beta");
  assert.equal(projectNameKey("  ALPHA\t  beta "), projectNameKey("alpha beta"));
  assert.equal(projectNameKey("Ａlpha"), projectNameKey("alpha"));
});

test("findDuplicateProjectByName enforces uniqueness on Create and Edit while allowing self-edit", () => {
  const existing = [
    { id: "proj-1", name: "Workforce Migration" },
    { id: "proj-2", name: "Client Portal" },
  ];

  // Create: duplicate ignoring case and extra whitespace
  const dupCreate = findDuplicateProjectByName(existing, "  workforce   MIGRATION  ");
  assert.equal(dupCreate?.id, "proj-1");

  // Create: distinct name allowed
  assert.equal(findDuplicateProjectByName(existing, "Workforce Migration v2"), undefined);

  // Edit: updating own name with different casing/spacing is allowed
  assert.equal(
    findDuplicateProjectByName(existing, "  WORKFORCE  migration ", "proj-1"),
    undefined
  );

  // Edit: renaming to another existing project's name is blocked
  const dupEdit = findDuplicateProjectByName(existing, " client   portal ", "proj-1");
  assert.equal(dupEdit?.id, "proj-2");
  assert.equal(DUPLICATE_PROJECT_NAME_MESSAGE, "A project with this name already exists");
});
