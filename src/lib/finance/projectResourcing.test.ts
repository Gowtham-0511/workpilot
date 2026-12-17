import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
  setMemberEndDateSchema,
  endsBeforeStart,
} from "./projectResourcing";

describe("assignDeliveryManagerSchema", () => {
  it("accepts a project + dm id", () => {
    const v = assignDeliveryManagerSchema.parse({
      projectId: "p1",
      deliveryManagerId: "u1",
    });
    assert.equal(v.deliveryManagerId, "u1");
  });
  it("rejects an empty dm id", () => {
    assert.throws(() =>
      assignDeliveryManagerSchema.parse({ projectId: "p1", deliveryManagerId: "" })
    );
  });
});

describe("addProjectMemberSchema", () => {
  it("accepts a full member payload", () => {
    const v = addProjectMemberSchema.parse({
      projectId: "p1",
      userId: "u2",
      projectRoleId: "r1",
      startDate: "2026-07-01",
      allocationPercentage: 50,
    });
    assert.equal(v.allocationPercentage, 50);
  });
  it("rejects a percentage over 100", () => {
    assert.throws(() =>
      addProjectMemberSchema.parse({
        projectId: "p1",
        userId: "u2",
        projectRoleId: "r1",
        startDate: "2026-07-01",
        allocationPercentage: 150,
      })
    );
  });
  it("rejects a percentage at or below 0", () => {
    assert.throws(() =>
      addProjectMemberSchema.parse({
        projectId: "p1",
        userId: "u2",
        projectRoleId: "r1",
        startDate: "2026-07-01",
        allocationPercentage: 0,
      })
    );
  });
});

describe("setMemberAllocationSchema", () => {
  it("accepts a valid percentage", () => {
    const v = setMemberAllocationSchema.parse({
      allocationId: "a1",
      allocationPercentage: 75,
    });
    assert.equal(v.allocationPercentage, 75);
  });
});

describe("removeProjectMemberSchema", () => {
  it("requires an allocation id", () => {
    assert.throws(() => removeProjectMemberSchema.parse({ allocationId: "" }));
  });
});

describe("allocation end date", () => {
  const base = {
    projectId: "p1",
    userId: "u2",
    projectRoleId: "r1",
    startDate: "2026-12-01",
    allocationPercentage: 50,
  };

  it("treats a missing or empty end date as none", () => {
    assert.equal(addProjectMemberSchema.parse(base).endDate, null);
    assert.equal(addProjectMemberSchema.parse({ ...base, endDate: "" }).endDate, null);
  });

  it("accepts an end date on or after the start date", () => {
    assert.equal(addProjectMemberSchema.parse({ ...base, endDate: "2026-12-01" }).endDate, "2026-12-01");
    assert.equal(addProjectMemberSchema.parse({ ...base, endDate: "2027-03-31" }).endDate, "2027-03-31");
  });

  it("rejects an end date before the start date", () => {
    assert.throws(() => addProjectMemberSchema.parse({ ...base, endDate: "2026-11-30" }), /End date cannot be before/);
  });

  it("rejects an invalid end date", () => {
    assert.throws(() => addProjectMemberSchema.parse({ ...base, endDate: "not-a-date" }));
  });

  it("lets an existing allocation set or clear its end date", () => {
    assert.equal(setMemberEndDateSchema.parse({ allocationId: "a1", endDate: "2027-01-15" }).endDate, "2027-01-15");
    assert.equal(setMemberEndDateSchema.parse({ allocationId: "a1", endDate: null }).endDate, null);
    assert.throws(() => setMemberEndDateSchema.parse({ allocationId: "", endDate: null }));
  });

  it("detects end dates before the start date", () => {
    assert.equal(endsBeforeStart("2026-12-01", "2026-11-30"), true);
    assert.equal(endsBeforeStart("2026-12-01", "2026-12-01"), false);
    assert.equal(endsBeforeStart("2026-12-01", null), false);
  });
});
