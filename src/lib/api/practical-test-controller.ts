import { appConfig } from "#/config";

import { BusinessBaseController } from "./base-controller";

/**
 * « Test pratique » (rabotka-backend PracticalTestController and
 * PracticalTestPublicController): the offer's test, sending it to a
 * careers-page candidate, and the candidate taking it from their status page.
 */

export type TestQuestionKind = "CHOICE" | "YES_NO" | "NUMBER";

/** A question with its right answer and points, as the team writes it. */
export type TestQuestion =
  | { kind: "CHOICE"; label: string; options: string[]; correct: number[]; points: number }
  | { kind: "YES_NO"; label: string; correct: "yes" | "no"; points: number }
  | { kind: "NUMBER"; label: string; min: number; max: number; points: number };

export type OfferTest = { questions: TestQuestion[]; timeLimitMinutes: number | null; updatedAt: string };

export type OfferTestCard = {
  test: OfferTest | null;
  /** « Reprendre le test d'une autre offre »: the business's other offers' tests, whole. */
  others: { offerId: string; title: string; questions: TestQuestion[]; timeLimitMinutes: number | null }[];
};

export type TestAttemptStatus = "SENT" | "STARTED" | "SUBMITTED" | "EXPIRED" | "CANCELLED";

/** Why a test ended: handed in, out of time, or the candidate left the page twice. */
export type TestEndReason = "SUBMITTED" | "TIME_UP" | "LEFT_PAGE";

/** The card's badge; `score` once handed in. */
export type TestBadge = { status: TestAttemptStatus; score: number | null };

export type BusinessTestAttempt = {
  status: TestAttemptStatus;
  sentAt: string;
  expiresAt: string;
  startedAt: string | null;
  submittedAt: string | null;
  timeLimitMinutes: number | null;
  score: number | null;
  points: number | null;
  maxPoints: number | null;
  /** Why it ended; null before, and on tests ended before it was kept. */
  endReason: TestEndReason | null;
  /** Times the candidate left the page while taking it. */
  leftCount: number;
  /** Once handed in: each question with its right answer and theirs. */
  rows: { question: TestQuestion; answer: string | null; right: boolean; points: number }[] | null;
};

export type ApplicationTest = {
  /** The offer's test as it is now, to edit before sending; null: none yet. */
  offerTest: { questions: TestQuestion[]; timeLimitMinutes: number | null } | null;
  attempt: BusinessTestAttempt | null;
  /** Why « Envoyer le test » is unavailable; null: it can go. */
  blocked: string | null;
};

/** On the status page: whether there is a test to take. Never the score. */
export type CandidateTestCard = {
  state: "TODO" | "STARTED" | "DONE" | "CLOSED";
  questions: number;
  timeLimitMinutes: number | null;
  expiresAt: string;
};

export type CandidateTestQuestion =
  | { kind: "CHOICE"; label: string; options: string[] }
  | { kind: "YES_NO" | "NUMBER"; label: string };

/** Whose test: a careers-page candidate's, or a Rabotka applicant's. */
export type TestKind = "careers" | "rabotka";

/** The test page: the questions only once started. */
export type CandidateTestView = {
  state: CandidateTestCard["state"];
  /** careers: with a status page to go back to; rabotka: opened from the app. Absent from an older backend. */
  kind?: TestKind;
  business: { name: string; logoUrl: string | null };
  jobTitle: string;
  language: "fr" | "en";
  questionCount: number;
  timeLimitMinutes: number | null;
  expiresAt: string;
  deadlineAt: string | null;
  questions: CandidateTestQuestion[] | null;
  /** One per question: the option index, "yes"/"no", or the number typed. */
  answers: (string | null)[] | null;
  /** Times they left the page; at `leaveLimit` the test ends. */
  leftCount: number;
  leaveLimit: number;
  /** Why it ended, once DONE. */
  endedBy: TestEndReason | null;
};

export const offerTestKey = (offerId: string) => ["offer-test", offerId];
export const applicationTestKey = (applicationId: string) => ["application-test", applicationId];
export const candidateTestKey = (token: string) => ["candidate-test", token];

const applicationTestPath = (applicationId: string, kind: TestKind) =>
  `/business/me/${kind === "careers" ? "external-applications" : "applications"}/${encodeURIComponent(applicationId)}/test`;

const status = (token: string) => `/public/careers/status/${encodeURIComponent(token)}/test`;

class PracticalTestController extends BusinessBaseController {
  offerTest(offerId: string): Promise<OfferTestCard> {
    return this.get(`/business/me/offers/${encodeURIComponent(offerId)}/test`);
  }

  saveOfferTest(offerId: string, input: { questions: TestQuestion[]; timeLimitMinutes: number | null }): Promise<OfferTestCard> {
    return this.put(`/business/me/offers/${encodeURIComponent(offerId)}/test`, input);
  }

  deleteOfferTest(offerId: string): Promise<OfferTestCard> {
    return this.delete(`/business/me/offers/${encodeURIComponent(offerId)}/test`);
  }

  /**
   * « Suggérer des questions »: not saved. `avoid`: those already in the
   * editor; `instructions`: the recruiter's own words to the AI; `count`: how
   * many to write (as many as they replace).
   */
  suggest(
    offerId: string,
    avoid: string[],
    ask: { instructions?: string; count?: number } = {},
  ): Promise<{ questions: TestQuestion[] }> {
    const instructions = ask.instructions?.trim();
    return this.post(`/business/me/offers/${encodeURIComponent(offerId)}/test/suggest`, {
      avoid,
      ...(instructions ? { instructions } : {}),
      ...(ask.count ? { count: ask.count } : {}),
    });
  }

  forApplication(applicationId: string, kind: TestKind = "careers"): Promise<ApplicationTest> {
    return this.get(applicationTestPath(applicationId, kind));
  }

  /** `test`: the questions as edited in the dialog, saved as the offer's test before sending. */
  send(
    applicationId: string,
    test?: { questions: TestQuestion[]; timeLimitMinutes: number | null },
    kind: TestKind = "careers",
  ): Promise<ApplicationTest> {
    return this.post(applicationTestPath(applicationId, kind), test ?? {});
  }

  take(token: string): Promise<CandidateTestView> {
    return this.get(status(token));
  }

  start(token: string): Promise<CandidateTestView> {
    return this.post(`${status(token)}/start`);
  }

  save(token: string, answers: string[]): Promise<{ savedAt: string }> {
    return this.put(`${status(token)}/answers`, { answers });
  }

  submit(token: string, answers: string[]): Promise<CandidateTestView> {
    return this.post(`${status(token)}/submit`, { answers });
  }

  /**
   * The candidate left the page: sent as it hides, with `keepalive` so it
   * still arrives on a reload or a closed tab. The answers ride along.
   */
  async left(token: string, answers: string[]): Promise<CandidateTestView> {
    const res = await fetch(`${appConfig.apiUrl}${status(token)}/left`, {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });
    if (!res.ok) throw new Error(`left: ${res.status}`);
    return (await res.json()) as CandidateTestView;
  }
}

const controller = new PracticalTestController();

export const getOfferTest = controller.offerTest.bind(controller);
export const saveOfferTest = controller.saveOfferTest.bind(controller);
export const deleteOfferTest = controller.deleteOfferTest.bind(controller);
export const suggestTestQuestions = controller.suggest.bind(controller);
export const getApplicationTest = controller.forApplication.bind(controller);
export const sendTest = controller.send.bind(controller);
export const getCandidateTest = controller.take.bind(controller);
export const startCandidateTest = controller.start.bind(controller);
export const saveCandidateTest = controller.save.bind(controller);
export const submitCandidateTest = controller.submit.bind(controller);
export const leaveCandidateTest = controller.left.bind(controller);
