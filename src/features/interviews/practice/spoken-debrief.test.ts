import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import type { Locale } from "#/i18n/config";
import { MESSAGES } from "#/i18n/messages";
import { spokenDebriefText } from "./spoken-debrief";

const t = (locale: Locale) => createTranslator({ locale, messages: MESSAGES[locale], namespace: "interviewPractice.debrief" });

const debrief = { score: 62, answers: [], tips: ["Soyez concret.", "Parlez plus lentement.", "Préparez une question."] };

describe("spokenDebriefText", () => {
  it("says the coach's spoken version when there is one", () => {
    expect(spokenDebriefText({ ...debrief, spoken: "  Bravo, 62 sur 100.  " }, t("fr"))).toBe("Bravo, 62 sur 100.");
  });

  it("falls back to the mark and the tips, as the backend says them", () => {
    expect(spokenDebriefText(debrief, t("fr"))).toBe(
      "Votre note est de 62 sur 100. Premier conseil : Soyez concret. Deuxième conseil : Parlez plus lentement. Troisième conseil : Préparez une question.",
    );
  });

  it("speaks English in an English session", () => {
    expect(spokenDebriefText({ ...debrief, tips: ["Be specific."], spoken: " " }, t("en"))).toBe(
      "Your mark is 62 out of 100. First tip: Be specific.",
    );
  });

  it("calls every tip after the third « third », as the backend does", () => {
    const four = { ...debrief, tips: ["a", "b", "c", "d"] };
    expect(spokenDebriefText(four, t("en"))).toMatch(/Third tip: c Third tip: d$/);
  });
});
