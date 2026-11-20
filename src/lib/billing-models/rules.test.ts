import assert from "node:assert/strict";
import test from "node:test";
import {
  assertBillingModelAssignable,
  assertBillingModelChange,
  billingModelSchema,
  buildBillingModelBreakdown,
  isInvoiceableBehavior,
  selectableBillingModels,
  BillingModelRuleError,
  type BillingModelInput,
  type BillingModelOption,
} from "./rules";

const input = (overrides: Partial<BillingModelInput> = {}): BillingModelInput => ({
  code: "RETAINER",
  name: "Monthly Retainer",
  behavior: "FIXED",
  sortOrder: 40,
  isActive: true,
  ...overrides,
});

const models: BillingModelOption[] = [
  { id: "tm", code: "TIME_AND_MATERIAL", name: "Time & Material", behavior: "HOURLY", isActive: true },
  { id: "fp", code: "FIXED_PRICE", name: "Fixed Price", behavior: "FIXED", isActive: true },
  { id: "old", code: "LEGACY", name: "Legacy", behavior: "FIXED", isActive: false },
  { id: "unused", code: "UNUSED_OLD", name: "Unused old", behavior: "HOURLY", isActive: false },
];

test("schema normalizes the code and rejects invalid values", () => {
  const parsed = billingModelSchema.parse({ ...input(), code: "  retainer_2 ", name: "  Retainer  " });
  assert.equal(parsed.code, "RETAINER_2");
  assert.equal(parsed.name, "Retainer");
  assert.equal(billingModelSchema.safeParse(input({ code: "has space" })).success, false);
  assert.equal(billingModelSchema.safeParse(input({ code: "X" })).success, false);
  assert.equal(billingModelSchema.safeParse({ ...input(), behavior: "HOURLY_PLUS" }).success, false);
  assert.equal(billingModelSchema.safeParse(input({ sortOrder: -1 })).success, false);
  assert.equal(billingModelSchema.safeParse(input({ sortOrder: 1.5 })).success, false);
});

test("a new model can be created while other models are active", () => {
  assert.doesNotThrow(() => assertBillingModelChange(null, input(), 3));
});

test("the code cannot change after creation", () => {
  const existing = { code: "RETAINER", behavior: "FIXED" as const, isActive: true, usageCount: 0 };
  assert.throws(() => assertBillingModelChange(existing, input({ code: "RETAINER_V2" }), 2), BillingModelRuleError);
});

test("the behavior is locked once clients or projects use the model", () => {
  const unused = { code: "RETAINER", behavior: "FIXED" as const, isActive: true, usageCount: 0 };
  assert.doesNotThrow(() => assertBillingModelChange(unused, input({ behavior: "HOURLY" }), 2));
  const used = { ...unused, usageCount: 3 };
  assert.throws(() => assertBillingModelChange(used, input({ behavior: "HOURLY" }), 2), /cannot be changed while 3/);
  assert.doesNotThrow(() => assertBillingModelChange(used, input({ name: "Renamed retainer" }), 2));
});

test("the last active model cannot be deactivated", () => {
  const existing = { code: "RETAINER", behavior: "FIXED" as const, isActive: true, usageCount: 5 };
  assert.throws(() => assertBillingModelChange(existing, input({ isActive: false }), 0), /At least one billing model/);
  assert.doesNotThrow(() => assertBillingModelChange(existing, input({ isActive: false }), 1));
});

test("only active models can be assigned, except a record keeping its current model", () => {
  assert.throws(() => assertBillingModelAssignable(null, null), /does not exist/);
  assert.doesNotThrow(() => assertBillingModelAssignable({ id: "tm", isActive: true }, null));
  assert.throws(() => assertBillingModelAssignable({ id: "old", isActive: false }, "tm"), /inactive/);
  assert.doesNotThrow(() => assertBillingModelAssignable({ id: "old", isActive: false }, "old"));
});

test("non-billable models are excluded from invoicing", () => {
  assert.equal(isInvoiceableBehavior("HOURLY"), true);
  assert.equal(isInvoiceableBehavior("FIXED"), true);
  assert.equal(isInvoiceableBehavior("NON_BILLABLE"), false);
});

test("breakdown lists active models and inactive models still in use", () => {
  const breakdown = buildBillingModelBreakdown(models, [
    { billingModelId: "tm" },
    { billingModelId: "tm" },
    { billingModelId: "old" },
  ]);
  assert.deepEqual(
    breakdown.map(({ id, count }) => [id, count]),
    [["tm", 2], ["fp", 0], ["old", 1]]
  );
});

test("form options include the record's inactive model but no other inactive ones", () => {
  assert.deepEqual(selectableBillingModels(models).map((m) => m.id), ["tm", "fp"]);
  assert.deepEqual(selectableBillingModels(models, "old").map((m) => m.id), ["tm", "fp", "old"]);
});
