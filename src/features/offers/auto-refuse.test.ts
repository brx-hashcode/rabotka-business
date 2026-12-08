import { describe, expect, it } from "vitest";

import type { Offer } from "#/lib/api/offer-controller";
import { offerFormValues, toOfferInput } from "./components/offer-form";

const knockout = { kind: "YES_NO" as const, label: "Permis B ?", options: [], required: true, knockout: true, accepted: ["yes"] };
const plain = { ...knockout, knockout: false, accepted: [] };

const form = (over: Partial<ReturnType<typeof offerFormValues>>) => ({
  ...offerFormValues(undefined, { countryCode: "CG", city: "Brazzaville" }),
  title: "Comptable",
  description: "Tenir la comptabilité",
  ...over,
});

describe("« Refus automatique » in the offer form", () => {
  it("is off on a new offer, 5 days ready when switched on", () => {
    const v = offerFormValues();
    expect(v.autoRefuse).toBe(false);
    expect(v.autoRefuseDays).toBe(5);
    expect(toOfferInput(form({ questions: [knockout] }), "Congo").autoRefuse).toBeNull();
  });

  it("sends the delay and the message, an empty one as the usual refusal", () => {
    const on = { autoRefuse: true, autoRefuseDays: 7, questions: [knockout] };
    expect(toOfferInput(form({ ...on, autoRefuseMessage: "  Merci {prenom}  " }), "Congo").autoRefuse).toEqual({
      days: 7,
      message: "Merci {prenom}",
    });
    expect(toOfferInput(form({ ...on, autoRefuseMessage: " " }), "Congo").autoRefuse).toEqual({ days: 7, message: null });
  });

  it("turns off with no éliminatoire question left: nobody to refuse", () => {
    const input = toOfferInput(form({ autoRefuse: true, questions: [plain] }), "Congo");
    expect(input.autoRefuse).toBeNull();
  });

  it("reads back an offer's setting for editing", () => {
    const offer = { autoRefuse: { days: 10, message: "Non merci" }, questions: [knockout] } as unknown as Offer;
    const v = offerFormValues(offer);
    expect([v.autoRefuse, v.autoRefuseDays, v.autoRefuseMessage]).toEqual([true, 10, "Non merci"]);
  });
});
