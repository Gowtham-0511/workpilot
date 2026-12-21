import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildProjectDayRules,
  isProjectOpenOn,
  lastAllocatedDay,
  entriesAfterAllocationEnd,
} from "./allocationEndDates";

describe("allocation end dates on timesheets", () => {
  it("allows the end date itself and blocks the days after it", () => {
    const rules = buildProjectDayRules([{ projectId: "p1", endDate: "2026-12-15" }], []);
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-14"), true);
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-15"), true);
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-16"), false);
  });

  it("keeps open-ended allocations open", () => {
    const rules = buildProjectDayRules([{ projectId: "p1", endDate: null }], []);
    assert.equal(isProjectOpenOn(rules, "p1", "2099-01-01"), true);
    assert.equal(lastAllocatedDay(rules, "p1"), null);
  });

  it("uses the latest end date when there are several allocations", () => {
    const rules = buildProjectDayRules(
      [
        { projectId: "p1", endDate: "2026-12-10" },
        { projectId: "p1", endDate: "2026-12-20" },
      ],
      []
    );
    assert.equal(lastAllocatedDay(rules, "p1"), "2026-12-20");
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-18"), true);
  });

  it("an open-ended allocation wins over a dated one", () => {
    const rules = buildProjectDayRules(
      [
        { projectId: "p1", endDate: "2026-12-10" },
        { projectId: "p1", endDate: null },
      ],
      []
    );
    assert.equal(isProjectOpenOn(rules, "p1", "2027-06-01"), true);
  });

  it("does not limit led projects or projects without an allocation", () => {
    const rules = buildProjectDayRules([{ projectId: "led", endDate: "2026-01-01" }], ["led", "bench"]);
    assert.equal(isProjectOpenOn(rules, "led", "2026-12-16"), true);
    assert.equal(isProjectOpenOn(rules, "bench", "2026-12-16"), true);
    assert.equal(isProjectOpenOn(rules, "other", "2026-12-16"), true);
  });

  it("finds only entries with hours after the end date", () => {
    const rules = buildProjectDayRules([{ projectId: "p1", endDate: "2026-12-15" }], []);
    const bad = entriesAfterAllocationEnd(rules, [
      { projectId: "p1", dayKey: "2026-12-15", hours: 8 },
      { projectId: "p1", dayKey: "2026-12-16", hours: 0 },
      { projectId: "p1", dayKey: "2026-12-17", hours: 4 },
    ]);
    assert.deepEqual(bad.map((e) => e.dayKey), ["2026-12-17"]);
  });
});

describe("project and allocation start dates (DF_0026)", () => {
  const rules = buildProjectDayRules(
    [{ projectId: "p1", startDate: "2026-12-09", endDate: null }],
    ["led"],
    [
      { projectId: "p1", startDate: "2026-12-08", endDate: "2026-12-31" },
      { projectId: "led", startDate: "2026-12-10", endDate: null },
    ]
  );

  it("blocks days before the project starts, even on projects the employee leads", () => {
    assert.equal(isProjectOpenOn(rules, "led", "2026-12-09"), false);
    assert.equal(isProjectOpenOn(rules, "led", "2026-12-10"), true);
  });

  it("blocks days before the allocation starts and after the project ends", () => {
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-08"), false);
    assert.equal(isProjectOpenOn(rules, "p1", "2026-12-09"), true);
    assert.equal(isProjectOpenOn(rules, "p1", "2027-01-01"), false);
  });

  it("explains why a day is closed", async () => {
    const { closedReason, describeClosedReason } = await import("./allocationEndDates");
    const reason = closedReason(rules, "led", "2026-12-01");
    assert.ok(reason);
    assert.equal(describeClosedReason(reason, "LED"), "LED starts on 2026-12-10");
    assert.equal(describeClosedReason(closedReason(rules, "p1", "2027-02-01")!, "P1"), "P1 ended on 2026-12-31");
  });
});
