import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PROJECT_DRAFT_STORAGE_KEY,
  clearProjectDraft,
  parseProjectDraft,
  readProjectDraft,
  saveProjectDraft,
  serializeProjectDraft,
  type ProjectDraftPayload,
  type StorageLike,
} from "./draft";

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

const sampleDraft: ProjectDraftPayload = {
  editProjectId: null,
  values: {
    approvalWorkflowId: "",
    projectCode: "PRJ-BETA",
    name: "Beta Migration",
    description: "In-progress description",
    clientId: "cli_1",
    offshoreLeadId: null,
    onsiteLeadId: null,
    projectManagerId: "usr_pm",
    deliveryManagerId: "",
    billingModelId: "bm_tm",
    startDate: "2026-05-01",
    endDate: "2026-06-30",
    status: "ACTIVE",
    isActive: true,
    taskIds: ["tsk_1"],
    includeDefaultTasks: true,
  },
  customFields: [{ type: "text", name: "Cost Center", value: "CC-42" }],
  savedAt: "2026-05-01T10:00:00.000Z",
};

describe("DF_0009: Project form sessionStorage draft persistence", () => {
  it("round-trips a create project draft with partial fields and custom fields", () => {
    const serialized = serializeProjectDraft(sampleDraft);
    const parsed = parseProjectDraft(serialized);
    assert.deepEqual(parsed, sampleDraft);
  });

  it("round-trips an edit project draft keyed by project id", () => {
    const storage = createMemoryStorage();
    const editDraft: ProjectDraftPayload = {
      ...sampleDraft,
      editProjectId: "prj_123",
      values: { ...sampleDraft.values, id: "prj_123", name: "Updated Beta" },
    };

    assert.equal(saveProjectDraft(editDraft, storage), true);
    assert.deepEqual(readProjectDraft("prj_123", storage), editDraft);
    assert.equal(readProjectDraft(null, storage), null);
    assert.equal(readProjectDraft("prj_other", storage), null);
    assert.deepEqual(readProjectDraft(undefined, storage), editDraft);
  });

  it("returns null safely on missing or malformed storage payloads", () => {
    const storage = createMemoryStorage();
    assert.equal(parseProjectDraft(null), null);
    assert.equal(parseProjectDraft("{not-valid-json"), null);
    assert.equal(parseProjectDraft(JSON.stringify({ wrong: true })), null);

    storage.setItem(PROJECT_DRAFT_STORAGE_KEY, "{broken");
    assert.equal(readProjectDraft(null, storage), null);
  });

  it("clears the saved draft after save or explicit discard", () => {
    const storage = createMemoryStorage();
    saveProjectDraft(sampleDraft, storage);
    assert.ok(readProjectDraft(null, storage));

    clearProjectDraft(storage);
    assert.equal(readProjectDraft(null, storage), null);
  });
});
