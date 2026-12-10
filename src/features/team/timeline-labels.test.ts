import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { MESSAGES } from "#/i18n/messages";

import { timelineDays, timelineLabel } from "./timeline-labels";

const awa = { id: "m", name: "Awa", role: "RECRUITER" as const };

const t = createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "team.timeline" });
const en = createTranslator({ locale: "en", messages: MESSAGES.en, namespace: "team.timeline" });
const label = (e: Parameters<typeof timelineLabel>[0]) => timelineLabel(e, t, "fr");

describe("timelineLabel", () => {
  it("says who decided when it is known", () => {
    expect(label({ at: "", kind: "RETAINED", member: awa })).toBe("Retenu par Awa");
    expect(label({ at: "", kind: "REFUSED", member: null })).toBe("Refusé");
  });

  it("says a refusal was the offer's « Refus automatique »", () => {
    expect(label({ at: "", kind: "REFUSED", member: null, automatic: true })).toBe(
      "Refusé automatiquement (question éliminatoire)",
    );
  });

  it("words notes, opinions and interviews", () => {
    expect(label({ at: "", kind: "OPINION", member: awa, verdict: "MAYBE" })).toBe("Avis de Awa : peut-être");
    expect(label({ at: "", kind: "NOTE", member: null })).toBe("Note d'un ancien membre");
    expect(
      label({ at: "", kind: "INTERVIEW", interview: { startsAt: "2026-11-04T10:00:00Z", status: "PENDING" } }),
    ).toMatch(/^Entretien proposé pour le 4 novembre à/);
  });

  it("words them in English too", () => {
    expect(timelineLabel({ at: "", kind: "OPINION", member: awa, verdict: "YES" }, en, "en")).toBe("Opinion of Awa: yes");
    expect(timelineLabel({ at: "", kind: "RETAINED", member: awa }, en, "en")).toBe("Hired by Awa");
  });
});

describe("timelineDays", () => {
  const now = new Date(2026, 11, 7, 15, 0);
  const at = (y: number, m: number, d: number, h = 10) => new Date(y, m, d, h).toISOString();

  it("groups by local day, today and yesterday by name", () => {
    const days = timelineDays(
      [
        { at: at(2026, 11, 7, 14), kind: "NOTE" },
        { at: at(2026, 11, 7, 9), kind: "VIEWED" },
        { at: at(2026, 11, 6), kind: "ANALYSED" },
        { at: at(2026, 10, 20), kind: "IMPORTED" },
      ],
      t,
      "fr",
      now,
    );
    expect(days.map((d) => [d.label, d.events.length])).toEqual([
      ["Aujourd'hui", 2],
      ["Hier", 1],
      ["vendredi 20 novembre", 1],
    ]);
  });

  it("writes the year only when it isn't this one", () => {
    const [day] = timelineDays([{ at: at(2025, 0, 3), kind: "APPLIED" }], en, "en", now);
    expect(day.label).toMatch(/2025/);
    expect(day.today).toBe(false);
  });
});
