import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { MESSAGES } from "#/i18n/messages";
import type { RulesScore } from "#/lib/api/offer-controller";
import { rulesBars, type RulesLabel } from "./rules-score";

const fr = createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "offers.rules" });
const en = createTranslator({ locale: "en", messages: MESSAGES.en, namespace: "offers.rules" });
const labels = createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "labels" });
const label = (k: RulesLabel) => labels(`criterion.${k}`);
const number = (n: number) => n.toLocaleString("fr-FR");

const rules: RulesScore = {
  applicationId: "a1",
  score: 81,
  parts: [
    { key: "trade", mark: 100, weight: 40, matched: true },
    { key: "experience", mark: 63, weight: 30, direct: 3, related: 1 },
    { key: "location", mark: 87, weight: 15, remote: false, km: 3.2, place: null },
    { key: "reliability", mark: 88, weight: 15, reliability: 90, rating: 4.6, ratings: 7 },
  ],
};

describe("rulesBars", () => {
  it("shows « Réponses » only when the offer scores its questions", () => {
    const scored = { ...rules, parts: [...rules.parts, { key: "answers" as const, mark: 70, weight: 30 }] };
    expect(rulesBars(scored, fr, label, number).at(-1)).toEqual({
      key: "answers",
      label: "Réponses",
      value: 70,
      detail: "70/100 aux questions notées",
    });
    const unscored = { ...rules, parts: [...rules.parts, { key: "answers" as const, mark: null, weight: 30 }] };
    expect(rulesBars(unscored, fr, label, number).map((b) => b.key)).not.toContain("answers");
  });

  it("gives each criterion its mark and the fact it rests on", () => {
    expect(rulesBars(rules, fr, label, number)).toEqual([
      { key: "trade", label: "Métier", value: 100, detail: "A le métier de l’offre" },
      { key: "experience", label: "Expérience", value: 63, detail: "3 missions dans ce métier, 1 dans un autre" },
      { key: "location", label: "Proximité", value: 87, detail: "À 3,2 km du poste" },
      { key: "reliability", label: "Fiabilité", value: 88, detail: "Fiabilité 90/100, 4,6/5 sur 7 avis" },
    ]);
  });

  it("says plainly what Rabotka doesn't know yet", () => {
    const newcomer: RulesScore = {
      applicationId: "a2",
      score: 85,
      parts: [
        { key: "trade", mark: null, weight: 40, matched: null },
        { key: "experience", mark: null, weight: 30, direct: 0, related: 0 },
        { key: "location", mark: 85, weight: 15, remote: false, km: null, place: "SAME_CITY" },
        { key: "reliability", mark: null, weight: 15, reliability: null, rating: null, ratings: 0 },
      ],
    };
    expect(rulesBars(newcomer, fr, label, number).map((b) => [b.value, b.detail])).toEqual([
      [null, "L’offre ne précise pas de métier"],
      [null, "Pas encore de mission menée sur Rabotka"],
      [85, "Même ville que le poste"],
      [null, "Pas encore d’historique sur Rabotka"],
    ]);
  });

  it("leaves out a criterion the admin weighted 0, and speaks English", () => {
    const bars = rulesBars(
      { ...rules, parts: rules.parts.map((p) => (p.key === "location" ? { ...p, weight: 0 } : p)) },
      en,
      label,
      (n) => n.toLocaleString("en-GB"),
    );
    expect(bars.map((b) => b.key)).toEqual(["trade", "experience", "reliability"]);
    expect(bars[1].detail).toBe("3 missions in this trade, 1 in another");
  });
});
