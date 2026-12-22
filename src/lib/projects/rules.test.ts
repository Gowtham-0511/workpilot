import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  duplicateProjectIssue,
  EMPTY_ELIGIBLE_MANAGERS_MESSAGE,
  formatManagerOptionLabel,
  canBeProjectManager,
  hasEligibleManagerRole,
  managerOptions,
  projectSaveIssue,
} from "./rules";

const project = { startDate: "2026-12-08", endDate: "2026-12-15", projectManagerId: "pm", deliveryManagerId: "dm" };

describe("projectSaveIssue", () => {
  it("accepts a valid project, including a one-day or open-ended one", () => {
    assert.equal(projectSaveIssue(project), null);
    assert.equal(projectSaveIssue({ ...project, endDate: project.startDate }), null);
    assert.equal(projectSaveIssue({ ...project, endDate: "" }), null);
  });
  it("rejects an end date before the start date", () => {
    assert.equal(projectSaveIssue({ ...project, startDate: "2026-12-15", endDate: "2026-12-08" })?.path, "endDate");
  });
  it("rejects a missing manager when creating and when editing", () => {
    for (const id of [undefined, "p1"]) {
      assert.equal(projectSaveIssue({ ...project, id, projectManagerId: null })?.path, "projectManagerId");
      assert.equal(projectSaveIssue({ ...project, id, deliveryManagerId: "" })?.path, "deliveryManagerId");
    }
    assert.equal(projectSaveIssue({ ...project, projectManagerId: undefined })?.path, "projectManagerId");
  });
  it("keeps current managers when an update leaves them out", () => {
    assert.equal(projectSaveIssue({ ...project, id: "p1", projectManagerId: undefined, deliveryManagerId: undefined }), null);
  });
});

describe("duplicateProjectIssue", () => {
  const existing = [
    { id: "p1", projectCode: "AMH-002", name: "Property Pulse QA" },
    { id: "p2", projectCode: "SYS-001", name: "Expense Pulse" },
  ];

  it("accepts a new code and name", () => {
    assert.equal(duplicateProjectIssue({ projectCode: "AMH-003", name: "Property Pulse" }, existing), null);
  });
  it("rejects a used name on create, ignoring case and extra spaces", () => {
    for (const name of ["Property Pulse QA", "property pulse qa", " Property  Pulse QA "]) {
      assert.equal(
        duplicateProjectIssue({ projectCode: "SYS-009", name }, existing),
        "This name is already used by project AMH-002 – Property Pulse QA."
      );
    }
  });
  it("rejects editing another project to a used name", () => {
    assert.equal(
      duplicateProjectIssue({ id: "p2", projectCode: "SYS-001", name: " property  pulse qa " }, existing),
      "This name is already used by project AMH-002 – Property Pulse QA."
    );
  });
  it("rejects a used code, ignoring case", () => {
    assert.match(duplicateProjectIssue({ projectCode: "amh-002", name: "Other" }, existing) ?? "", /code 'AMH-002' already exists/);
  });
  it("lets a project keep its own code and name", () => {
    assert.equal(duplicateProjectIssue({ id: "p1", projectCode: "AMH-002", name: "Property Pulse QA" }, existing), null);
    assert.equal(duplicateProjectIssue({ id: "p1", projectCode: "AMH-002", name: " property  pulse qa " }, existing), null);
  });
});

describe("canBeProjectManager", () => {
  const roles = (...names: string[]) => names.map((name) => ({ isActive: true, role: { name, isActive: true } }));

  it("allows anyone with Can Manage Projects turned on, whatever their role", () => {
    assert.equal(canBeProjectManager({ canManageProjects: true, userRoles: roles("Employee", "Finance") }), true);
  });
  it("still allows Approver and Admin roles without it", () => {
    assert.equal(canBeProjectManager({ canManageProjects: false, userRoles: roles("Approver") }), true);
  });
  it("rejects people with neither", () => {
    assert.equal(canBeProjectManager({ canManageProjects: false, userRoles: roles("Employee", "Finance") }), false);
  });
});

describe("hasEligibleManagerRole", () => {
  it("allows active users with Approver or Admin role (case-insensitive)", () => {
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "Approver", isActive: true } }]),
      true
    );
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "admin", isActive: true } }]),
      true
    );
    assert.equal(
      hasEligibleManagerRole([
        { isActive: true, role: { name: "Employee", isActive: true } },
        { isActive: true, role: { name: "Approver", isActive: true } },
      ]),
      true
    );
  });

  it("rejects Employee, Finance, TMG, or inactive Approver/Admin assignments", () => {
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "Employee", isActive: true } }]),
      false
    );
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "Finance", isActive: true } }]),
      false
    );
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "TMG", isActive: true } }]),
      false
    );
    assert.equal(
      hasEligibleManagerRole([{ isActive: false, role: { name: "Approver", isActive: true } }]),
      false
    );
    assert.equal(
      hasEligibleManagerRole([{ isActive: true, role: { name: "Admin", isActive: false } }]),
      false
    );
  });
});

describe("managerOptions", () => {
  const person = (id: string, displayName: string, isEligibleManager = true) => ({
    id,
    displayName,
    email: `${id}@example.com`,
    isEligibleManager,
  });
  const eligible = [person("b", "Tarun", true), person("a", "Gowtham", true)];

  it("offers only eligible Approver/Admin users sorted by name", () => {
    const result = managerOptions(eligible);
    assert.deepEqual(result.map((p) => p.id), ["a", "b"]);
    assert.ok(result.every((p) => p.isEligibleManager));
  });

  it("keeps an existing project's non-eligible manager marked '(not eligible)'", () => {
    const result = managerOptions(eligible, {
      id: "c",
      displayName: "Aakash Duraisamy",
      email: "aakashd@systechusa.com",
    });
    assert.deepEqual(result.map((p) => p.id), ["c", "a", "b"]);
    assert.equal(result[0]?.isEligibleManager, false);
    assert.equal(
      formatManagerOptionLabel(result[0]!),
      "Aakash Duraisamy (aakashd@systechusa.com) (not eligible)"
    );
  });

  it("returns empty when no eligible managers exist so UI shows empty message", () => {
    assert.equal(managerOptions([]).length, 0);
    assert.match(EMPTY_ELIGIBLE_MANAGERS_MESSAGE, /No eligible managers/);
  });
});
