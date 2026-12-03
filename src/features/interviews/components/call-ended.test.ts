import { describe, expect, it } from "vitest";

import type { InterviewReport } from "#/lib/api/types";
import { createTranslator } from "next-intl";

import { MESSAGES } from "#/i18n/messages";
import { applicationHref, applicationOf, hasTopic, reportStage, untilText as until, waitProgress, withTopic } from "./call-ended";
import { joinText } from "./interview-report-panel";

const fr = createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "interviews.ended" });
const untilText = (at: string, now: number) => until(at, now, fr);

const report = (over: Partial<InterviewReport> = {}): InterviewReport => ({
  notes: "",
  report: null,
  writing: false,
  writingError: null,
  scheduledFor: null,
  generatedAt: null,
  sentAt: null,
  updatedAt: null,
  ...over,
});

describe("the end of the call", () => {
  it("tells where the report stands", () => {
    expect(reportStage(report({ writing: true, scheduledFor: "2026-11-15T10:02:00Z" }), true)).toBe("waiting");
    expect(reportStage(report({ writing: true }), true)).toBe("writing");
    expect(reportStage(report({ report: { resume: "x" } as InterviewReport["report"], generatedAt: "2026-11-15T10:03:00Z" }), true)).toBe("ready");
    expect(reportStage(report({ writingError: "Échec" }), true)).toBe("failed");
    expect(reportStage(report(), true)).toBe("none");
    // Without the plan's visio: notes only, no AI report to wait for.
    expect(reportStage(report(), false)).toBe("locked");
    expect(reportStage(undefined, false)).toBe("locked");
  });

  it("counts down to the report", () => {
    const now = new Date("2026-11-15T10:00:00Z").getTime();
    expect(untilText("2026-11-15T10:01:30Z", now)).toBe("dans 1 min 30");
    expect(untilText("2026-11-15T10:02:00Z", now)).toBe("dans 2 min");
    expect(untilText("2026-11-15T10:00:20Z", now)).toBe("dans 20 s");
    expect(untilText("2026-11-15T09:59:00Z", now)).toBe("dans 0 s");
  });

  it("fills the bar as the wait runs out", () => {
    const now = new Date("2026-11-15T10:00:00Z").getTime();
    expect(waitProgress("2026-11-15T10:02:00Z", now)).toBe(0);
    expect(waitProgress("2026-11-15T10:01:00Z", now)).toBe(0.5);
    expect(waitProgress("2026-11-15T09:59:00Z", now)).toBe(1);
  });
});

describe("the note after the call", () => {
  it("adds a heading at the end, ready to type under", () => {
    expect(withTopic("", "Points forts :")).toBe("Points forts :\n");
    expect(withTopic("Bon contact.  \n", "Points forts :")).toBe("Bon contact.\n\nPoints forts :\n");
    expect(hasTopic("Bon contact.\n\nPoints forts :\n", "Points forts :")).toBe(true);
    expect(hasTopic("Points forts : bon contact", "Points forts :")).toBe(false);
  });

  it("dictates under a heading without a stray period", () => {
    expect(joinText("Points forts :\n", "bon contact")).toBe("Points forts :\nBon contact");
    expect(joinText("Points forts :", "bon contact")).toBe("Points forts : Bon contact");
    expect(joinText("Bon contact", "dispo en juin")).toBe("Bon contact. Dispo en juin");
  });

  it("finds the candidate's application and its card on the offer", () => {
    const c = { offerId: "o1", applicationId: null, externalApplicationId: "e1", cvResumeId: null, email: null };
    expect(applicationOf(c)).toEqual({ kind: "external", id: "e1" });
    expect(applicationHref(c)).toBe("/espace/offres/o1?candidature=e1");
    expect(applicationOf({ ...c, externalApplicationId: null, cvResumeId: "r1" })).toBeNull();
    expect(applicationHref({ ...c, offerId: null })).toBeNull();
    expect(applicationOf(undefined)).toBeNull();
  });
});
