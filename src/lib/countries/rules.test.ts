import assert from "node:assert/strict";
import test from "node:test";
import {
  countryPolicySchema,
  holidaySchema,
  isIsoCountryCode,
  isIsoCurrencyCode,
  lettersOnly,
  supportedTimeZones,
  weeklyHoursFor,
} from "./rules";

const policy = {
  code: "IN", name: "India", currency: "INR", timezone: "Asia/Kolkata", dateFormat: "DD/MM/YYYY", timeFormat: "24h",
  isActive: true, workingDays: 6, workingHoursPerDay: 8, weekStart: "MONDAY" as const, allowOvertime: true, weekendDays: "SUNDAY",
};

test("only real ISO country and currency codes are accepted (DF_0027)", () => {
  assert.equal(isIsoCountryCode("IN"), true);
  assert.equal(isIsoCountryCode("US"), true);
  assert.equal(isIsoCountryCode("1N"), false);
  assert.equal(isIsoCountryCode("Q#"), false);
  assert.equal(isIsoCurrencyCode("INR"), true);
  assert.equal(isIsoCurrencyCode("CAD"), true);
  assert.equal(isIsoCurrencyCode("12$"), false);
  assert.equal(isIsoCurrencyCode("ABC"), false);
  assert.equal(countryPolicySchema.safeParse({ ...policy, currency: "1NR" }).success, false);
  assert.equal(countryPolicySchema.safeParse({ ...policy, code: "I1" }).success, false);
});

test("code fields drop digits and symbols as they are typed", () => {
  assert.equal(lettersOnly("in1$r", 3), "INR");
  assert.equal(lettersOnly("u-s-a", 2), "US");
});

test("weekly hours are calculated from days and daily hours (DF_0028)", () => {
  assert.equal(weeklyHoursFor(6, 8), 48);
  assert.equal(weeklyHoursFor(5, 7.5), 37.5);
  const parsed = countryPolicySchema.parse({ ...policy, weeklyHours: 40 } as typeof policy);
  assert.equal(parsed.weeklyHours, 48);
});

test("time zone must come from the IANA list (DF_0032)", () => {
  assert.ok(supportedTimeZones().includes("Asia/Kolkata"));
  assert.ok(supportedTimeZones().includes("UTC"));
  assert.equal(countryPolicySchema.safeParse({ ...policy, timezone: "India time" }).success, false);
});

test("blank or symbol-only holiday names are rejected (DF_0033)", () => {
  const holiday = { countryId: "c", holidayName: "Diwali", holidayDate: "2026-11-08", isOptional: false };
  assert.equal(holidaySchema.safeParse(holiday).success, true);
  assert.equal(holidaySchema.safeParse({ ...holiday, holidayName: "   " }).success, false);
  assert.equal(holidaySchema.safeParse({ ...holiday, holidayName: "--" }).success, false);
  assert.equal(holidaySchema.safeParse({ ...holiday, holidayDate: "" }).success, false);
  assert.equal(holidaySchema.parse({ ...holiday, holidayName: "  Diwali " }).holidayName, "Diwali");
});
