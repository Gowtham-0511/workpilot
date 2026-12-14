import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { projectSaveIssue } from "./rules";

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
