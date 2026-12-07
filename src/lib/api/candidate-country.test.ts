import { describe, expect, it } from "vitest";

import { ALL_COUNTRIES, countryParams } from "./candidate-controller";

describe("countryParams", () => {
  it("asks nothing for the business's own country (the backend's default)", () => {
    expect(countryParams(undefined).toString()).toBe("");
    expect(countryParams(null).toString()).toBe("");
    expect(countryParams("").toString()).toBe("");
  });

  it("names another country", () => {
    expect(countryParams("CD").toString()).toBe("countries=CD");
  });

  it("asks for every country", () => {
    expect(countryParams(ALL_COUNTRIES).toString()).toBe("allCountries=true");
  });
});
