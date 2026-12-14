import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clientRecordData, clientSaveIssue } from "./rules";

const contact = { email: "pat@example.com", isActive: true };

describe("clientSaveIssue", () => {
  it("accepts a valid client", () => {
    assert.equal(clientSaveIssue({ currency: "INR", contacts: [contact] }), null);
  });
  it("rejects currencies that are not real ISO codes", () => {
    for (const currency of ["3T3", "@#$", "ZZZ", "US"]) {
      assert.match(clientSaveIssue({ currency, contacts: [contact] }) ?? "", /valid 3-letter currency/);
    }
  });
  it("requires at least one active contact", () => {
    assert.match(clientSaveIssue({ currency: "USD", contacts: [] }) ?? "", /at least one active/);
    assert.match(clientSaveIssue({ currency: "USD", contacts: [{ ...contact, isActive: false }] }) ?? "", /at least one active/);
  });
  it("rejects the same email twice, ignoring case and spaces", () => {
    assert.match(clientSaveIssue({ currency: "USD", contacts: [contact, { ...contact, email: " PAT@example.com " }] }) ?? "", /more than one contact/);
  });
});

describe("clientRecordData", () => {
  const client = { clientCode: "ACME", name: "Acme", legalName: "", countryId: "c", currency: "USD", billingModelId: "billing_model_time_and_material", isActive: true };
  const customFields = [{ name: "GST", type: "text" as const, value: "123" }];

  it("includes custom fields, and an empty list so they can be cleared", () => {
    assert.deepEqual(clientRecordData({ ...client, customFields }).customFields, customFields);
    assert.deepEqual(clientRecordData({ ...client, customFields: [] }).customFields, []);
  });
  it("leaves stored custom fields alone when they are omitted", () => {
    assert.equal(clientRecordData(client).customFields, undefined);
  });
});
