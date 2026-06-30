import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildFallbackDescriptions,
  generateEntryDescriptions,
  type DescriptionSlot,
} from "./timesheetSuggestions";
import { isAzureOpenAIConfigured } from "./azureOpenAI";

const slot = (overrides: Partial<DescriptionSlot> = {}): DescriptionSlot => ({
  slotId: "day1#projA",
  weekday: "Monday",
  projectName: "Apollo",
  activityName: "Development",
  billingType: "BILLABLE",
  ...overrides,
});

describe("buildFallbackDescriptions", () => {
  it("produces one description per slot, keyed by slotId", () => {
    const slots = [
      slot({ slotId: "a", projectName: "Apollo", activityName: "Development" }),
      slot({ slotId: "b", projectName: "Zephyr", activityName: "Testing" }),
    ];
    const result = buildFallbackDescriptions(slots);

    assert.deepEqual(Object.keys(result).sort(), ["a", "b"]);
    assert.equal(result.a, "Development on Apollo");
    assert.equal(result.b, "Testing on Zephyr");
  });

  it("returns an empty map for no slots", () => {
    assert.deepEqual(buildFallbackDescriptions([]), {});
  });
});

describe("generateEntryDescriptions", () => {
  it("short-circuits to an empty map for no slots (no network call)", async () => {
    const result = await generateEntryDescriptions([], {
      employeeName: "Sam",
      recentDescriptions: [],
    });
    assert.deepEqual(result, {});
  });

  // Exercises the deterministic fallback path only. Skipped when Azure is
  // configured so the unit suite never makes a live API call.
  it("falls back to a description for every slot when AI is unconfigured", {
    skip: isAzureOpenAIConfigured()
      ? "Azure OpenAI configured — skipping offline fallback assertion"
      : false,
  }, async () => {
    const slots = [slot({ slotId: "x" }), slot({ slotId: "y" })];
    const result = await generateEntryDescriptions(slots, {
      employeeName: "Sam",
      recentDescriptions: [],
    });

    for (const s of slots) {
      assert.ok(result[s.slotId], `missing description for ${s.slotId}`);
      assert.equal(typeof result[s.slotId], "string");
      assert.ok(result[s.slotId].length > 0);
    }
  });
});
