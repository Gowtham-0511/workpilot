// "libphonenumber-js/max" loses its metadata under tsx (npm test), so pass it in.
import { isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/core";
import metadata from "libphonenumber-js/max/metadata";

/**
 * Standard international form of a phone number, or null when it is not valid.
 * Numbers without a "+" are read as local to the given country (ISO code).
 */
export function formatPhone(phone: string, countryCode: string): string | null {
  const country = countryCode.trim().toUpperCase() as CountryCode;
  const parsed = parsePhoneNumberFromString(phone.trim(), {
    defaultCountry: isSupportedCountry(country, metadata) ? country : undefined,
    extract: false,
  }, metadata);
  return parsed?.isValid() ? parsed.formatInternational() : null;
}

/** Link for a phone saved by formatPhone; the extension needs its own syntax. */
export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/\s*ext\.\s*/, ";ext=").replace(/\s/g, "")}`;
}
