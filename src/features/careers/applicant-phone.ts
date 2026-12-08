import { getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import examples from "libphonenumber-js/examples.mobile.json";

/**
 * The countries Rabotka Business is open in (rabotka-backend
 * `BUSINESS_COUNTRIES`), used until the catalog answers. The backend refuses
 * an applicant's number from anywhere else.
 */
export const APPLY_COUNTRIES = ["CG", "CD", "CM", "GA", "BJ", "CI", "SN", "SL", "KE", "UG", "RW", "ZM", "MZ"] as const;

/** The number as the server takes it (E.164), or null when it is not valid in an offered country. */
export function applicantPhone(country: string, typed: string, offered: readonly string[]): string | null {
  const value = typed.trim();
  if (!value) return null;
  const number = parsePhoneNumberFromString(value, country as CountryCode);
  return number?.isValid() && number.country && offered.includes(number.country) ? number.number : null;
}

/** A pasted `+243 …`: the country it names, when it is one of the offered. */
export function countryOfTyped(typed: string, offered: readonly string[]): string | null {
  const value = typed.trim();
  if (!value.startsWith("+") && !value.startsWith("00")) return null;
  const number = parsePhoneNumberFromString(value.replace(/^00/, "+"));
  return number?.country && offered.includes(number.country) ? number.country : null;
}

export const callingCode = (country: string) => getCountryCallingCode(country as CountryCode);

/** A mobile number as people write it there (« 06 123 45 67 » in Congo). */
export const exampleNumber = (country: string) => getExampleNumber(country as CountryCode, examples)?.formatNational() ?? "";

/** The flag emoji of an ISO 3166-1 alpha-2 code. */
export const flagOf = (country: string) =>
  String.fromCodePoint(...[...country.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
