import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clientSaveIssue } from "./rules";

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
