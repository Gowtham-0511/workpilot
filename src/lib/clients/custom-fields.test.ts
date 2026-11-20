import assert from "node:assert/strict";
import test from "node:test";
import { customFieldsSchema, readCustomFields } from "./custom-fields";
import { ClientValidation } from "./rules";

test("custom field names are trimmed and duplicates are rejected without regard to case", () => {
  assert.deepEqual(customFieldsSchema.parse([{ name: " GST Number ", value: " 123 " }]), [{ name: "GST Number", type: "text", value: "123" }]);
  assert.equal(customFieldsSchema.safeParse([{ name: "GST", value: "1" }, { name: " gst ", value: "2" }]).success, false);
});

test("custom fields enforce bounds and require a name but permit an empty value", () => {
  for (const fields of [
    [{ name: " ", value: "123" }],
    [{ name: "x".repeat(81), value: "" }],
    [{ name: "GST", value: "x".repeat(2001) }],
    Array.from({ length: 31 }, (_, index) => ({ name: `Field ${index}`, value: "" })),
  ]) assert.equal(customFieldsSchema.safeParse(fields).success, false);
  assert.equal(customFieldsSchema.safeParse([{ name: "GST", value: "" }]).success, true);
  assert.deepEqual(readCustomFields(null), []);
});

test("omitted fields preserve existing values while an explicit empty array clears them", () => {
  const client = { clientCode: "TEST", name: "Test client", countryId: "country", currency: "USD", billingModelId: "billing_model_time_and_material", isActive: true, contacts: [] };
  assert.equal(ClientValidation.parse(client).customFields, undefined);
  assert.deepEqual(ClientValidation.parse({ ...client, customFields: [] }).customFields, []);
});


test("date fields validate real calendar dates and preserve date-only storage", () => {
  for (const value of ["2026-11-03", "2024-02-29", ""]) {
    const fields = [{ name: "Contract Expiry", type: "date", value }];
    assert.deepEqual(customFieldsSchema.parse(fields), fields);
  }
  for (const value of ["2026-02-29", "2026-04-31", "03/11/2026", "2026-11-03T00:00:00Z", "tomorrow"]) {
    const result = customFieldsSchema.safeParse([{ name: "Expiry", type: "date", value }]);
    assert.equal(result.success, false);
    if (!result.success) assert.deepEqual(result.error.issues[0].path, [0, "value"]);
  }
  assert.equal(customFieldsSchema.safeParse([{ name: "Expiry", type: "unknown", value: "" }]).success, false);
  assert.deepEqual(readCustomFields([{ name: "Legacy", value: "unchanged" }]), [{ name: "Legacy", type: "text", value: "unchanged" }]);
});
