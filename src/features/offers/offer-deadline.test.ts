import { describe, expect, it } from "vitest";

import { offerFormValues, toOfferInput } from "./components/offer-form";

const form = (over: Partial<ReturnType<typeof offerFormValues>>) => ({
  ...offerFormValues(undefined, { countryCode: "CG", city: "Brazzaville" }),
  title: "Comptable",
  description: "Tenir la comptabilité",
  ...over,
});

describe("the offer's date, by contract type", () => {
  it("keeps a CDI's application deadline when one is set", () => {
    const input = toOfferInput(form({ employmentType: "CDI", scheduledDate: "2027-01-15", scheduledTime: "" }), "Congo");
    expect(input.scheduled_at).toBe(new Date("2027-01-15T23:59").toISOString());
  });

  it("leaves a CDI without a deadline open until the business closes it", () => {
    const input = toOfferInput(form({ employmentType: "CDI", scheduledDate: "" }), "Congo");
    expect(input.scheduled_at).toBeNull();
  });

  it("keeps a mission's day and hour", () => {
    const input = toOfferInput(form({ employmentType: "MISSION", scheduledDate: "2027-01-15", scheduledTime: "08:30" }), "Congo");
    expect(input.scheduled_at).toBe(new Date("2027-01-15T08:30").toISOString());
  });
});
