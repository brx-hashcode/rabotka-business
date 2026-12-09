import { describe, expect, it } from "vitest";

import type { PracticeSession, PracticeState } from "#/lib/api/interview-practice-controller";
import { debriefPending, finishedSessions, practiceAction, practiceStep, purchaseArrived, scoreTone, showPracticeCard } from "./practice-state";

const state = (over: Partial<PracticeState> = {}): PracticeState => ({
  open: true,
  used: 0,
  bought: 0,
  left: 1,
  canStart: true,
  block: null,
  nextAt: null,
  language: "fr",
  questions: 5,
  maxSeconds: 120,
  price: null,
  inProgressId: null,
  sessions: [],
  ...over,
});

const PRICE = { amount: 1000, currency: "XAF", label: "1 000 FCFA" };

const session = (over: Partial<PracticeSession> = {}): PracticeSession => ({
  id: "s1",
  status: "IN_PROGRESS",
  language: "fr",
  createdAt: "2026-12-08T10:00:00.000Z",
  finishedAt: null,
  questions: [0, 1, 2, 3, 4].map((index) => ({ index, text: `Q${index}`, answer: null })),
  answered: 0,
  debrief: null,
  debriefStatus: null,
  ...over,
});

describe("practiceAction", () => {
  it("starts when a free session is left", () => {
    expect(practiceAction(state())).toEqual({ kind: "start" });
  });

  it("starts when the country has no price (left null)", () => {
    expect(practiceAction(state({ used: 2, left: null }))).toEqual({ kind: "start" });
  });

  it("resumes the session under way, before anything else", () => {
    expect(practiceAction(state({ inProgressId: "abc", canStart: false, block: "IN_PROGRESS" }))).toEqual({
      kind: "resume",
      sessionId: "abc",
    });
  });

  it("asks to pay, with the price as the backend wrote it", () => {
    expect(practiceAction(state({ used: 1, left: 0, canStart: false, block: "PAY", price: PRICE }))).toEqual({
      kind: "pay",
      priceLabel: "1 000 FCFA",
    });
  });

  it("waits for the daily cap to lift", () => {
    const nextAt = "2026-12-09T10:00:00.000Z";
    expect(practiceAction(state({ used: 3, left: null, canStart: false, block: "DAILY_CAP", nextAt }))).toEqual({
      kind: "wait",
      nextAt,
    });
  });

  it("is closed when the interview is over", () => {
    expect(practiceAction(state({ open: false, canStart: false, block: "CLOSED" }))).toEqual({ kind: "closed" });
  });

  it("never offers to pay without a price", () => {
    expect(practiceAction(state({ canStart: false, block: "PAY", price: null }))).toEqual({ kind: "closed" });
  });
});

describe("showPracticeCard", () => {
  it("shows while open, or while past sessions can be read again", () => {
    expect(showPracticeCard(state())).toBe(true);
    expect(showPracticeCard(state({ open: false, sessions: [{ id: "a", createdAt: "", status: "DONE", score: 70 }] }))).toBe(true);
  });

  it("hides when closed with no session, or not loaded", () => {
    expect(showPracticeCard(state({ open: false }))).toBe(false);
    expect(showPracticeCard(undefined)).toBe(false);
  });
});

describe("finishedSessions", () => {
  it("keeps only the finished ones", () => {
    const s = state({
      sessions: [
        { id: "b", createdAt: "", status: "IN_PROGRESS", score: null },
        { id: "a", createdAt: "", status: "DONE", score: 62 },
      ],
    });
    expect(finishedSessions(s).map((x) => x.id)).toEqual(["a"]);
  });
});

describe("practiceStep", () => {
  it("resumes at the first unanswered question", () => {
    expect(practiceStep(session({ answered: 2 }))).toEqual({ kind: "question", index: 2 });
  });

  it("is the debrief once done", () => {
    expect(practiceStep(session({ status: "DONE", answered: 5 }))).toEqual({ kind: "debrief" });
  });
});

describe("debriefPending", () => {
  it("waits only while the debrief is written", () => {
    expect(debriefPending(session({ status: "DONE", debriefStatus: "WRITING" }))).toBe(true);
    expect(debriefPending(session({ status: "DONE", debriefStatus: "FAILED" }))).toBe(false);
    expect(debriefPending(session({ status: "DONE", debriefStatus: "DONE" }))).toBe(false);
    expect(debriefPending(undefined)).toBe(false);
  });
});

describe("scoreTone", () => {
  it("splits at 45 and 70", () => {
    expect(scoreTone(80)).toBe("good");
    expect(scoreTone(70)).toBe("good");
    expect(scoreTone(50)).toBe("fair");
    expect(scoreTone(44)).toBe("low");
  });
});

describe("purchaseArrived", () => {
  it("is true once one more session is bought", () => {
    expect(purchaseArrived(0, state({ bought: 1 }))).toBe(true);
    expect(purchaseArrived(1, state({ bought: 1 }))).toBe(false);
    expect(purchaseArrived(0, undefined)).toBe(false);
  });
});
