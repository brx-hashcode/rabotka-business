import { describe, expect, it } from "vitest";

import type { CareersOfferSummary } from "#/lib/api/careers-controller";
import { NO_FILTERS, REMOTE, filterChoices, filterOffers, isFiltered } from "./offer-filters";

const offer = (o: Partial<CareersOfferSummary>) =>
  ({ title: "Poste", summary: null, city: null, isRemote: false, employmentType: "CDI", category: null, ...o }) as CareersOfferSummary;

const offers = [
  offer({ title: "Développeur Full Stack", city: "Kinshasa", employmentType: "CDI" }),
  offer({ title: "Analyste financier", city: "Brazzaville", employmentType: "CONSULTANT" }),
  offer({ title: "Head of Data", isRemote: true, city: "Paris", employmentType: "CDI", category: { name: "Informatique", icon: "💻" } }),
  offer({ title: "Designer UX", city: "Brazzaville", employmentType: "CDI", summary: "Concevoir les écrans de paiement" }),
];

describe("filterChoices", () => {
  it("offers each contract and place, the most frequent first, remote as a place", () => {
    expect(filterChoices(offers)).toEqual({ types: ["CDI", "CONSULTANT"], places: ["Brazzaville", "Kinshasa", REMOTE] });
  });

  it("leaves out a filter with only one choice", () => {
    expect(filterChoices([offers[0], offer({ city: "Kinshasa" })])).toEqual({ types: [], places: [] });
  });
});

describe("filterOffers", () => {
  it("finds words whatever their accents and case", () => {
    expect(filterOffers(offers, { ...NO_FILTERS, q: "developpeur" }).map((o) => o.title)).toEqual(["Développeur Full Stack"]);
    expect(filterOffers(offers, { ...NO_FILTERS, q: "ÉCRANS paiement" }).map((o) => o.title)).toEqual(["Designer UX"]);
    expect(filterOffers(offers, { ...NO_FILTERS, q: "informatique" }).map((o) => o.title)).toEqual(["Head of Data"]);
  });

  it("keeps what matches every filter", () => {
    expect(filterOffers(offers, { q: "", type: "CDI", place: "Brazzaville" }).map((o) => o.title)).toEqual(["Designer UX"]);
    expect(filterOffers(offers, { q: "", type: null, place: REMOTE }).map((o) => o.title)).toEqual(["Head of Data"]);
  });

  it("keeps everything with no filter", () => {
    expect(filterOffers(offers, NO_FILTERS)).toHaveLength(4);
    expect(isFiltered(NO_FILTERS)).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, q: "  " })).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, place: REMOTE })).toBe(true);
  });
});
