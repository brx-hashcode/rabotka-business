import type { TestQuestion, TestQuestionKind } from "#/lib/api/practical-test-controller";

/**
 * « Test pratique »: the editor's working copy of a question. Numbers stay
 * text while typed; the backend checks the saved test again.
 */

export const TEST_QUESTIONS_MAX = 20;
export const TEST_OPTIONS_MIN = 2;
export const TEST_OPTIONS_MAX = 6;
export const TEST_POINTS_MAX = 10;
export const TEST_LABEL_MAX = 300;
export const TEST_OPTION_MAX = 120;
/** The time limits offered, in minutes; null: none. */
export const TEST_TIME_LIMITS = [null, 10, 15, 20, 30, 45, 60, 90] as const;

export type TestDraft = {
  kind: TestQuestionKind;
  label: string;
  /** CHOICE */
  options: string[];
  correct: number[];
  /** YES_NO */
  yes: "yes" | "no";
  /** NUMBER: the range of right answers; `max` empty means exactly `min`. */
  min: string;
  max: string;
  points: number;
};

export function blankDraft(kind: TestQuestionKind = "CHOICE"): TestDraft {
  return { kind, label: "", options: ["", "", ""], correct: [], yes: "yes", min: "", max: "", points: 1 };
}

export function toDraft(q: TestQuestion): TestDraft {
  const base = blankDraft(q.kind);
  if (q.kind === "CHOICE") return { ...base, label: q.label, options: [...q.options], correct: [...q.correct], points: q.points };
  if (q.kind === "YES_NO") return { ...base, label: q.label, yes: q.correct, points: q.points };
  return { ...base, label: q.label, min: String(q.min), max: q.max === q.min ? "" : String(q.max), points: q.points };
}

/** « 12,5 », « 1 200 » → a number; anything else → null. */
export function readNumber(raw: string): number | null {
  const s = raw.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** What keeps a question from being saved, as a key of `offers.test.problem`; null: none. */
export type DraftProblem = "label" | "options" | "duplicate" | "correct" | "allCorrect" | "number" | "range";

export function draftProblem(d: TestDraft): DraftProblem | null {
  if (!d.label.trim()) return "label";
  if (d.kind === "CHOICE") {
    const options = d.options.map((o) => o.trim());
    if (options.length < TEST_OPTIONS_MIN || options.some((o) => !o)) return "options";
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return "duplicate";
    if (d.correct.length === 0) return "correct";
    if (d.correct.length >= options.length) return "allCorrect";
  }
  if (d.kind === "NUMBER") {
    const min = readNumber(d.min);
    const max = d.max.trim() ? readNumber(d.max) : min;
    if (min === null || max === null) return "number";
    if (min > max) return "range";
  }
  return null;
}

/** The question as saved; only for a draft without a problem. */
export function fromDraft(d: TestDraft): TestQuestion {
  const label = d.label.trim();
  const points = Math.min(TEST_POINTS_MAX, Math.max(1, Math.round(d.points) || 1));
  if (d.kind === "CHOICE") {
    return { kind: "CHOICE", label, options: d.options.map((o) => o.trim()), correct: [...d.correct].sort((a, b) => a - b), points };
  }
  if (d.kind === "YES_NO") return { kind: "YES_NO", label, correct: d.yes, points };
  const min = readNumber(d.min) ?? 0;
  return { kind: "NUMBER", label, min, max: d.max.trim() ? (readNumber(d.max) ?? min) : min, points };
}

/** A kind changed: what still makes sense is kept (the label, the points). */
export function withTestKind(d: TestDraft, kind: TestQuestionKind): TestDraft {
  return { ...blankDraft(kind), label: d.label, points: d.points };
}

/** An option removed: the right answers after it move up one. */
export function withoutOption(d: TestDraft, index: number): TestDraft {
  return {
    ...d,
    options: d.options.filter((_, i) => i !== index),
    correct: d.correct.filter((c) => c !== index).map((c) => (c > index ? c - 1 : c)),
  };
}

export const totalPoints = (drafts: TestDraft[]) => drafts.reduce((sum, d) => sum + d.points, 0);

/** The right answer, in words, for the team's eyes. */
export function rightAnswerText(q: TestQuestion, yes: string, no: string, between: (min: string, max: string) => string): string {
  if (q.kind === "CHOICE") return q.correct.map((i) => q.options[i]).join(" · ");
  if (q.kind === "YES_NO") return q.correct === "yes" ? yes : no;
  return q.min === q.max ? String(q.min) : between(String(q.min), String(q.max));
}

/** A candidate's answer, in words: the option chosen, Oui/Non, or the number typed. */
export function answerText(q: TestQuestion, answer: string | null, yes: string, no: string): string | null {
  if (answer === null) return null;
  if (q.kind === "CHOICE") return q.options[Number(answer)] ?? null;
  if (q.kind === "YES_NO") return answer === "yes" ? yes : answer === "no" ? no : null;
  return answer;
}
