import { describe, expect, it } from "vitest";

import { pickMessages } from "./pick-messages";

const all = {
  careers: { title: "Carrières" },
  ui: { close: "Fermer" },
  subscription: { pay: { title: "Paiement" }, dialog: { title: "Validez" }, page: { title: "Abonnement" } },
};

describe("pickMessages", () => {
  it("keeps whole namespaces", () => {
    expect(pickMessages(all, ["careers", "ui"])).toEqual({ careers: all.careers, ui: all.ui });
  });

  it("keeps parts of a namespace at their place", () => {
    expect(pickMessages(all, ["subscription.pay", "subscription.dialog"])).toEqual({
      subscription: { pay: { title: "Paiement" }, dialog: { title: "Validez" } },
    });
  });

  it("leaves out what does not exist", () => {
    expect(pickMessages(all, ["nothing", "subscription.none"])).toEqual({});
  });
});
