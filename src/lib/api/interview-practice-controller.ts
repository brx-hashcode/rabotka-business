import { appConfig } from "#/config";
import { SessionError } from "#/lib/auth/session-client";
import { BusinessBaseController } from "./base-controller";

/** Why no new session can start, if none can. */
export type PracticeBlock = "CLOSED" | "IN_PROGRESS" | "DAILY_CAP" | "PAY";

/** `GET public/interviews/:token/practice`: what the « S'entraîner à l'entretien » card shows. */
export type PracticeState = {
  /** Still before the interview's end, and not cancelled or declined. */
  open: boolean;
  used: number;
  bought: number;
  /** Sessions that start without paying; null: the country has no price, they are free. */
  left: number | null;
  canStart: boolean;
  block: PracticeBlock | null;
  /** When the daily cap lets the next one start (ISO). */
  nextAt: string | null;
  language: "fr" | "en";
  questions: number;
  maxSeconds: number;
  /** One more session; `label` is already written for people (« 1 000 FCFA »). */
  price: { amount: number; currency: string; label: string } | null;
  inProgressId: string | null;
  /** Newest first. */
  sessions: PracticeSessionSummary[];
};

export type PracticeSessionSummary = { id: string; createdAt: string; status: "IN_PROGRESS" | "DONE"; score: number | null };

export type PracticeDebrief = {
  score: number;
  answers: { good: string; improve: string }[];
  tips: string[];
  /** The coach's spoken version (70–110 words), said at the end; older debriefs have none. */
  spoken?: string;
};

/** One session as the candidate sees it. */
export type PracticeSession = {
  id: string;
  status: "IN_PROGRESS" | "DONE";
  language: "fr" | "en";
  createdAt: string;
  finishedAt: string | null;
  questions: { index: number; text: string; answer: { transcript: string; seconds: number } | null }[];
  answered: number;
  debrief: PracticeDebrief | null;
  /** WRITING while the debrief is written after the last answer; FAILED: it could not be. */
  debriefStatus: "WRITING" | "DONE" | "FAILED" | null;
};

/** An answer taken: the session as it now is, and what the recruiter says to it before the next question. */
export type PracticeAnswered = PracticeSession & {
  /** « Merci, c'est très clair. »; null: the answer was already taken (a retry). */
  reaction: string | null;
};

const base = (token: string) => `/public/interviews/${encodeURIComponent(token)}/practice`;

/**
 * « S'entraîner à l'entretien », from the invitation's private link: no
 * account, the link is the key. Only the candidate ever sees it.
 */
class InterviewPracticeController extends BusinessBaseController {
  state(token: string): Promise<PracticeState> {
    return this.get(base(token));
  }

  /** Starts a session (or gives back the one under way): the AI writes its questions, a few seconds. */
  start(token: string): Promise<PracticeSession> {
    return this.post(base(token));
  }

  session(token: string, id: string): Promise<PracticeSession> {
    return this.get(`${base(token)}/${encodeURIComponent(id)}`);
  }

  /** The recording, transcribed in the request (a few seconds); answers go in order. */
  answer(token: string, id: string, index: number, file: File, seconds: number): Promise<PracticeAnswered> {
    const form = new FormData();
    form.append("file", file);
    form.append("seconds", String(Math.round(seconds)));
    return this.post(`${base(token)}/${encodeURIComponent(id)}/answers/${index}`, form);
  }

  /** A mobile-money request for one more session, paid on the public pay API. */
  buy(token: string): Promise<{ payToken: string }> {
    return this.post(`${base(token)}/buy`);
  }
}

const controller = new InterviewPracticeController();

export const getPracticeState = controller.state.bind(controller);
export const startPractice = controller.start.bind(controller);
export const getPracticeSession = controller.session.bind(controller);
export const answerPractice = controller.answer.bind(controller);
export const buyPractice = controller.buy.bind(controller);

export const practiceStateKey = (token: string) => ["interview-practice", token] as const;
export const practiceSessionKey = (token: string, id: string) => ["interview-practice", token, id] as const;

/**
 * A question said aloud (MP3), whole in memory: Safari plays a blob, not a
 * URL the API answers without ranges. Null: no voice for it, the browser's
 * own reads it.
 */
export async function fetchPracticeAudio(token: string, id: string, index: number): Promise<Blob | null> {
  const res = await fetch(`${appConfig.apiUrl}${base(token)}/${encodeURIComponent(id)}/questions/${index}/audio`);
  if (res.status === 404) return null;
  if (!res.ok) throw new SessionError("", res.status, {});
  return res.blob();
}

/** The reaction to an answer said aloud (MP3, made with the answer). Null: no voice, the browser's own says it. */
export async function fetchPracticeReactionAudio(token: string, id: string, index: number): Promise<Blob | null> {
  const res = await fetch(`${appConfig.apiUrl}${base(token)}/${encodeURIComponent(id)}/answers/${index}/reaction/audio`);
  if (res.status === 404) return null;
  if (!res.ok) throw new SessionError("", res.status, {});
  return res.blob();
}

/** The debrief said aloud (MP3, written with it). Null: no voice, the browser's own reads it. */
export async function fetchPracticeDebriefAudio(token: string, id: string): Promise<Blob | null> {
  const res = await fetch(`${appConfig.apiUrl}${base(token)}/${encodeURIComponent(id)}/debrief/audio`);
  if (res.status === 404) return null;
  if (!res.ok) throw new SessionError("", res.status, {});
  return res.blob();
}
