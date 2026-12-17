import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatPhone, phoneHref } from "./phone";

describe("formatPhone", () => {
  it("formats local numbers for every country in use", () => {
    assert.equal(formatPhone("9876543210", "IN"), "+91 98765 43210");
    assert.equal(formatPhone("(202) 456-1111", "US"), "+1 202 456 1111");
    assert.equal(formatPhone("416-967-1111", "CA"), "+1 416 967 1111");
    assert.equal(formatPhone("050 123 4567", "AE"), "+971 50 123 4567");
    assert.equal(formatPhone("8123 4567", "SG"), "+65 8123 4567");
  });
  it("keeps extensions and is stable when saved again", () => {
    const saved = formatPhone("202-456-1111 ext 123", "US");
    assert.equal(saved, "+1 202 456 1111 ext. 123");
    assert.equal(formatPhone(saved!, "IN"), saved);
  });
  it("needs + when the country code is not a known ISO code", () => {
    assert.equal(formatPhone("9876543210", "XYZ"), null);
    assert.equal(formatPhone("+919876543210", "XYZ"), "+91 98765 43210");
  });
});

it("phoneHref builds a dialable link", () => {
  assert.equal(phoneHref("+1 202 456 1111 ext. 123"), "tel:+12024561111;ext=123");
});
