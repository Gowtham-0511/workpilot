import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { duplicateProjectIssue, managerOptions, projectSaveIssue } from "./rules";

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
  const existing = [{ id: "p1", projectCode: "AMH-002", name: "Property Pulse QA" }];

  it("accepts a new code and name", () => {
    assert.equal(duplicateProjectIssue({ projectCode: "AMH-003", name: "Property Pulse" }, existing), null);
  });
  it("rejects a used name, ignoring case and extra spaces", () => {
    for (const name of ["Property Pulse QA", "property pulse qa", " Property  Pulse QA "]) {
      assert.match(duplicateProjectIssue({ projectCode: "SYS-009", name }, existing) ?? "", /already used by project AMH-002/);
    }
  });
  it("rejects a used code, ignoring case", () => {
    assert.match(duplicateProjectIssue({ projectCode: "amh-002", name: "Other" }, existing) ?? "", /code 'AMH-002' already exists/);
  });
  it("lets a project keep its own code and name", () => {
    assert.equal(duplicateProjectIssue({ id: "p1", projectCode: "AMH-002", name: "Property Pulse QA" }, existing), null);
  });
});

describe("managerOptions", () => {
  const person = (id: string, canManageProjects: boolean) => ({ id, displayName: id, email: `${id}@example.com`, canManageProjects });
  const people = [person("lead", true), person("associate", false), person("current", false)];

  it("offers only people who can manage projects", () => {
    assert.deepEqual(managerOptions(people).map((p) => p.id), ["lead"]);
  });
  it("also keeps the project's current manager", () => {
    assert.deepEqual(managerOptions(people, "current").map((p) => p.id), ["lead", "current"]);
  });
});
