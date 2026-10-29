import { AsYouType, getCountries, getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import examples from "libphonenumber-js/examples.mobile.json";

/** Shared phone helpers (browser and server). Numbers are stored in international E.164 form, e.g. +233240986467. */
export type { CountryCode };
export const DEFAULT_COUNTRY: CountryCode = "GH";

/** Returns the E.164 number if `input` is a valid phone number, else null. Numbers without a "+" are read as `fallback` country. */
export function toE164(input: string, fallback: CountryCode = DEFAULT_COUNTRY): string | null {
  const p = parsePhoneNumberFromString(input.trim(), fallback);
  return p?.isValid() ? p.number : null;
}
export const isValidPhone = (input: string, fallback: CountryCode = DEFAULT_COUNTRY) => toE164(input, fallback) !== null;

/** Country of a valid number (e.g. "GH"), or undefined. */
export const countryOf = (input: string, fallback: CountryCode = DEFAULT_COUNTRY) => parsePhoneNumberFromString(input.trim(), fallback)?.country;

/** "+233 24 098 6467" style; falls back to the raw text when it can't be parsed. */
export function formatIntl(input: string, fallback: CountryCode = DEFAULT_COUNTRY) {
  return parsePhoneNumberFromString(input.trim(), fallback)?.formatInternational() ?? input;
}

/** Splits a stored number into the picker's country and the national digits shown in the box. */
export function splitPhone(value: string, fallback: CountryCode = DEFAULT_COUNTRY): { country: CountryCode; national: string } {
  const p = value ? parsePhoneNumberFromString(value.trim(), fallback) : undefined;
  if (p?.country) return { country: p.country, national: new AsYouType(p.country).input(p.nationalNumber) };
  return { country: fallback, national: "" };
}

/** Builds the stored value from the picker's country and typed digits ("" when nothing typed). */
export function joinPhone(country: CountryCode, typed: string): string {
  const digits = typed.replace(/\D/g, "");
  if (!digits) return "";
  const p = parsePhoneNumberFromString(digits, country);
  return p ? p.number : `+${getCountryCallingCode(country)}${digits.replace(/^0+/, "")}`;
}

export const formatTyped = (country: CountryCode, typed: string) => new AsYouType(country).input(typed.replace(/\D/g, ""));
export const dialCode = (c: CountryCode) => getCountryCallingCode(c);
export const examplePhone = (c: CountryCode) => getExampleNumber(c, examples)?.formatNational() ?? "";

const PINNED: CountryCode[] = ["GH", "NG", "TG", "CI", "BF", "GB", "US"];
export const ALL_COUNTRIES: CountryCode[] = getCountries();
export const countryFlag = (c: string) => String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));

/** Countries ordered for the picker: popular ones first, then A–Z by localised name. */
export function orderedCountries(nameOf: (c: CountryCode) => string): CountryCode[] {
  const rest = ALL_COUNTRIES.filter((c) => !PINNED.includes(c)).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return [...PINNED, ...rest];
}
