import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clientRecordData, clientSaveIssue } from "./rules";

const country = { code: "IN", name: "India" };
const contact = { name: "Pat", email: "pat@example.com", isActive: true };

describe("clientSaveIssue", () => {
  it("accepts a valid client", () => {
    assert.equal(clientSaveIssue({ country, currency: "INR", contacts: [contact] }), null);
  });
  it("rejects currencies that are not real ISO codes", () => {
    for (const currency of ["3T3", "@#$", "ZZZ", "US"]) {
      assert.match(clientSaveIssue({ country, currency, contacts: [contact] }) ?? "", /valid 3-letter currency/);
    }
  });
  it("requires at least one active contact", () => {
    assert.match(clientSaveIssue({ country, currency: "USD", contacts: [] }) ?? "", /at least one active/);
    assert.match(clientSaveIssue({ country, currency: "USD", contacts: [{ ...contact, isActive: false }] }) ?? "", /at least one active/);
  });
  it("rejects the same email twice, ignoring case and spaces", () => {
    assert.match(clientSaveIssue({ country, currency: "USD", contacts: [contact, { ...contact, email: " PAT@example.com " }] }) ?? "", /more than one contact/);
  });
  it("rejects the same phone number twice in any format, but allows namesakes (DF_0012)", () => {
    const first = { ...contact, phone: "+91 98765 43210" };
    const second = { ...contact, email: "pat2@example.com", phone: "98765 43210" };
    assert.match(clientSaveIssue({ country, currency: "INR", contacts: [first, second] }) ?? "", /different phone number/);
    assert.equal(clientSaveIssue({ country, currency: "INR", contacts: [first, { ...second, phone: "+91 91234 56789" }] }), null);
    assert.equal(clientSaveIssue({ country, currency: "INR", contacts: [contact, { ...contact, email: "other@example.com" }] }), null);
  });
});

describe("client contact checks", () => {
  const check = (over: object) => clientSaveIssue({ country, currency: "INR", contacts: [{ ...contact, ...over }] });

  it("keeps phone optional", () => {
    for (const phone of [undefined, null, "", "  "]) assert.equal(check({ phone }), null);
  });
  it("accepts numbers local to the client's country, or any country with +", () => {
    for (const phone of ["98765 43210", "+1 202-456-1111"]) assert.equal(check({ phone }), null);
  });
  it("rejects invalid numbers, naming the contact and country", () => {
    for (const phone of ["abc", "12345", "98765 43210 abc", "+1 123"]) {
      assert.match(check({ phone }) ?? "", /valid phone number for Pat/);
    }
  });
  it("requires letters in the name, in any language", () => {
    assert.match(check({ name: "12345" }) ?? "", /must contain letters/);
    for (const name of ["José", "प्रिया", "Agent 47"]) assert.equal(check({ name }), null);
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
