import type { PracticeSession, PracticeState } from "#/lib/api/interview-practice-controller";

/**
 * What the « S'entraîner à l'entretien » card (and the practice page before a
 * session) offers, read from the practice state:
 * - `resume`: a session is under way, « Reprendre »;
 * - `start`: one can start, free (left, or no price in the country);
 * - `pay`: the free one is used, « Payer {price} et s'entraîner »;
 * - `wait`: three already in 24 hours, until `nextAt`;
 * - `closed`: the interview is over, cancelled or declined: only past debriefs.
 */
export type PracticeAction =
  | { kind: "resume"; sessionId: string }
  | { kind: "start" }
  | { kind: "pay"; priceLabel: string }
  | { kind: "wait"; nextAt: string | null }
  | { kind: "closed" };

export function practiceAction(s: PracticeState): PracticeAction {
  if (s.inProgressId) return { kind: "resume", sessionId: s.inProgressId };
  if (!s.open || s.block === "CLOSED") return { kind: "closed" };
  if (s.canStart) return { kind: "start" };
  if (s.block === "DAILY_CAP") return { kind: "wait", nextAt: s.nextAt };
  // Paying needs a price; without one sessions are free and PAY cannot come.
  if (s.block === "PAY" && s.price) return { kind: "pay", priceLabel: s.price.label };
  return { kind: "closed" };
}

/** Nothing to start and nothing to read again: no card at all. */
export function showPracticeCard(s: PracticeState | undefined): boolean {
  return !!s && (s.open || s.sessions.length > 0);
}

/** The sessions whose debrief can be opened: the finished ones, newest first. */
export function finishedSessions(s: PracticeState) {
  return s.sessions.filter((x) => x.status === "DONE");
}

/**
 * Where a session is: the question to answer (by `answered`, so a session
 * left halfway resumes there), or its debrief once all are answered.
 */
export type PracticeStep = { kind: "question"; index: number } | { kind: "debrief" };

export function practiceStep(session: PracticeSession): PracticeStep {
  if (session.status === "DONE" || session.answered >= session.questions.length) return { kind: "debrief" };
  return { kind: "question", index: session.answered };
}

/** Still waiting for the debrief to be written: keep asking. */
export function debriefPending(session: PracticeSession | undefined): boolean {
  return !!session && session.status === "DONE" && session.debriefStatus === "WRITING";
}

/** The score's tone: green from 70, amber from 45, else red. */
export function scoreTone(score: number): "good" | "fair" | "low" {
  if (score >= 70) return "good";
  if (score >= 45) return "fair";
  return "low";
}

/** Whether the practice state shows a purchase: more sessions bought than before paying. */
export function purchaseArrived(before: number, now: PracticeState | undefined): boolean {
  return !!now && now.bought > before;
}
