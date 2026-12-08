import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { MESSAGES } from "#/i18n/messages";

const fr = createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "offers.form.benchmark" });
const en = createTranslator({ locale: "en", messages: MESSAGES.en, namespace: "offers.form.benchmark" });

describe("« Repères de salaire » words", () => {
  it("says the range, where it comes from and how many offers", () => {
    expect(
      fr("range", { where: fr("inCity", { city: "Pointe-Noire" }), low: "150 000 FCFA", high: "250 000 FCFA", per: "/ mois", offers: "12", count: 12 }),
    ).toBe("Pour ce métier à Pointe-Noire, les offres publiées sur Rabotka paient entre 150 000 FCFA et 250 000 FCFA / mois (12 offres).");
    expect(en("about", { where: en("inCountry"), amount: "$900", per: "/ month", offers: "5", count: 5 })).toBe(
      "For this trade across the country, jobs posted on Rabotka pay about $900 / month (5 jobs).",
    );
  });
});
