import { describe, expect, it } from "vitest";

import { offerBadges, offerPay } from "./offer-facts";

const suffix = (flow: string) => ({ MONTHLY: "/ mois", DAILY: "/ jour" })[flow] ?? flow;

describe("offerBadges", () => {
  it("says new, closing within a week, and more than one post", () => {
    expect(offerBadges({ isNew: true, closesInDays: 3, quantity: 4 })).toEqual([
      { kind: "new" },
      { kind: "closing", days: 3 },
      { kind: "posts", count: 4 },
    ]);
  });

  it("says nothing of a far closing date, one post or no number", () => {
    expect(offerBadges({ isNew: false, closesInDays: 8, quantity: 1 })).toEqual([]);
    expect(offerBadges({ closesInDays: null, quantity: null })).toEqual([]);
  });

  it("still warns on the last day", () => {
    expect(offerBadges({ closesInDays: 0, quantity: null })).toEqual([{ kind: "closing", days: 0 }]);
  });
});

describe("offerPay", () => {
  it("is null when the offer shows no pay", () => {
    expect(offerPay({ amount: null, currency: "XAF", paymentFlow: null }, "fr", suffix)).toBeNull();
    expect(offerPay({ amount: 0, currency: "XAF", paymentFlow: "MONTHLY" }, "fr", suffix)).toBeNull();
    expect(offerPay({}, "fr", suffix)).toBeNull();
  });

  it("formats it in the offer's own currency, with its flow", () => {
    expect(offerPay({ amount: 350000, currency: "XAF", paymentFlow: "MONTHLY" }, "fr", suffix)).toMatch(
      /^350\s000 FCFA \/ mois$/,
    );
    expect(offerPay({ amount: 50, currency: "USD", paymentFlow: "DAILY" }, "en", suffix)).toBe("$50 / jour");
  });
});
