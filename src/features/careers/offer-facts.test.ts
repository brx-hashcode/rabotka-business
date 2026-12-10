import { describe, expect, it } from "vitest";

import { offerBadges, offerPay, publishedAgo } from "./offer-facts";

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

describe("publishedAgo", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it("speaks in days, then weeks, months and years", () => {
    expect(publishedAgo(ago(0), now, "fr")).toBe("aujourd’hui");
    expect(publishedAgo(ago(3), now, "fr")).toBe("il y a 3 jours");
    expect(publishedAgo(ago(15), now, "fr")).toBe("il y a 2 semaines");
    expect(publishedAgo(ago(65), now, "en")).toBe("2 months ago");
    expect(publishedAgo(ago(400), now, "en")).toBe("last year");
  });

  it("never says a date in the future", () => {
    expect(publishedAgo(ago(-1), now, "fr")).toBe("aujourd’hui");
  });
});
