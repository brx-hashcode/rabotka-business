import type { ScoreBar } from "#/features/cv-screening/components/score-details";
import type { Translator } from "#/i18n/translator";
import type { RulesPart, RulesScore } from "#/lib/api/offer-controller";

/** The label key of each criterion (`labels.criterion.*`). */
const LABEL: Record<RulesPart["key"], "trade" | "experience" | "proximity" | "reliability"> = {
  trade: "trade",
  experience: "experience",
  location: "proximity",
  reliability: "reliability",
};

/** What a mark rests on, in one line: the facts, never the formula. */
function detail(p: RulesPart, t: Translator<"offers.rules">, number: (n: number) => string): string {
  switch (p.key) {
    case "trade":
      return p.matched === null ? t("trade.none") : p.matched ? t("trade.yes") : t("trade.no");
    case "experience":
      return p.direct + p.related === 0 ? t("experience.none") : t("experience.some", { direct: p.direct, related: p.related });
    case "location":
      if (p.remote) return t("location.remote");
      if (p.km !== null) return t("location.km", { km: number(p.km) });
      return p.place ? t(`location.${p.place}`) : t("location.unknown");
    case "reliability":
      return p.reliability === null && p.ratings === 0
        ? t("reliability.none")
        : t("reliability.known", {
            reliability: p.reliability ?? "–",
            rating: p.rating !== null ? number(p.rating) : "–",
            ratings: p.ratings,
          });
  }
}

/** The Score Rabotka as bars: the mark of each criterion and the fact under it. */
export function rulesBars(
  rules: RulesScore,
  t: Translator<"offers.rules">,
  label: (key: "trade" | "experience" | "proximity" | "reliability") => string,
  number: (n: number) => string,
): ScoreBar[] {
  return rules.parts
    .filter((p) => p.weight > 0)
    .map((p) => ({ key: p.key, label: label(LABEL[p.key]), value: p.mark, detail: detail(p, t, number) }));
}
