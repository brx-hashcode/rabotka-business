import { describe, expect, it } from "vitest";

import { APPLY_COUNTRIES, applicantPhone, countryOfTyped, exampleNumber, flagOf } from "./applicant-phone";

describe("an applicant's phone", () => {
  it("is read in the chosen country, the leading 0 kept where it belongs", () => {
    expect(applicantPhone("CG", "06 123 45 67", APPLY_COUNTRIES)).toBe("+242061234567");
    expect(applicantPhone("CD", "081 234 5678", APPLY_COUNTRIES)).toBe("+243812345678");
    expect(applicantPhone("KE", "0712 345678", APPLY_COUNTRIES)).toBe("+254712345678");
  });

  it("is refused when incomplete, or from a country not offered", () => {
    expect(applicantPhone("CG", "06 123 45", APPLY_COUNTRIES)).toBeNull();
    expect(applicantPhone("CG", "", APPLY_COUNTRIES)).toBeNull();
    expect(applicantPhone("CG", "+33 6 12 34 56 78", APPLY_COUNTRIES)).toBeNull();
  });

  it("follows a pasted international number to its country", () => {
    expect(countryOfTyped("+243 81 234 5678", APPLY_COUNTRIES)).toBe("CD");
    expect(countryOfTyped("00221 77 123 45 67", APPLY_COUNTRIES)).toBe("SN");
    expect(countryOfTyped("+33 6 12 34 56 78", APPLY_COUNTRIES)).toBeNull();
    expect(countryOfTyped("06 123 45 67", APPLY_COUNTRIES)).toBeNull();
  });

  it("shows an example and a flag for each offered country", () => {
    for (const c of APPLY_COUNTRIES) expect(exampleNumber(c)).not.toBe("");
    expect(flagOf("CG")).toBe("🇨🇬");
  });
});
