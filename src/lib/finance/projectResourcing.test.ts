import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignDeliveryManagerSchema,
  addProjectMemberSchema,
  setMemberAllocationSchema,
  removeProjectMemberSchema,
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
