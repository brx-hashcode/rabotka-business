import type { ApplicantAnswer, OfferQuestion, QuestionKind, QuestionScoring } from "#/lib/api/offer-controller";

export const MAX_QUESTIONS = 5;
/** The most points one answer can be worth, and the steps a number or a date can have. */
export const MAX_POINTS = 10;
export const MAX_STEPS = 4;

/*
 * The kinds' names and hints are offers.questions.kind.* / .hint.*; the
 * suggestions' words offers.questions.suggestions, in this order.
 */

/**
 * Kinds whose answer can set an application aside. Never a free answer, a
 * file or a « Réponse vocale » (the server refuses it).
 */
export const CAN_KNOCK_OUT: QuestionKind[] = ["YES_NO", "CHOICE", "NUMBER", "DATE"];
/** Kinds whose answers can be worth points: the same, a free answer, a file or a recording cannot. */
export const CAN_SCORE: QuestionKind[] = CAN_KNOCK_OUT;

/** Points as typed: a whole number from 0 to 10. */
export function points(raw: string | number): number {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) ? Math.min(MAX_POINTS, Math.max(0, n)) : 0;
}

/** Points to start from when a business switches scoring on. */
export function startScoring(q: OfferQuestion): QuestionScoring | null {
  if (q.kind === "YES_NO") return { yes: 5, no: 0 };
  if (q.kind === "CHOICE") return { points: q.options.map(() => 0) };
  if (q.kind === "NUMBER") return { steps: [{ min: "", points: 5 }] };
  if (q.kind === "DATE") return { steps: [{ until: "", points: 5 }] };
  return null;
}

/**
 * The points as the server takes them: one per option that is kept, only
 * steps that are filled in; null when nothing is worth anything.
 */
export function cleanScoring(q: OfferQuestion, keptOptions: string[]): QuestionScoring | null {
  const s = q.scoring;
  if (!s || !CAN_SCORE.includes(q.kind)) return null;
  let out: QuestionScoring | null = null;
  if (q.kind === "CHOICE" && "points" in s) {
    out = { points: keptOptions.map((o) => points(s.points[q.options.findIndex((x) => x.trim() === o)] ?? 0)) };
  } else if (q.kind === "YES_NO" && "yes" in s) {
    out = { yes: points(s.yes), no: points(s.no) };
  } else if (q.kind === "NUMBER" && "steps" in s) {
    const steps = (s.steps as { min: number | string; points: number }[])
      .map((st) => ({ min: String(st.min).trim().replace(",", "."), points: points(st.points) }))
      .filter((st) => /^\d+(\.\d{1,2})?$/.test(st.min))
      .map((st) => ({ min: Number(st.min), points: st.points }));
    out = steps.length ? { steps } : null;
  } else if (q.kind === "DATE" && "steps" in s) {
    const steps = (s.steps as { until: string; points: number }[]).filter((st) => /^\d{4}-\d{2}-\d{2}$/.test(st.until));
    out = steps.length ? { steps: steps.map((st) => ({ until: st.until, points: points(st.points) })) } : null;
  }
  return out && maxOf(out) > 0 ? out : null;
}

/** The most points a question's answers give. */
export function maxOf(s: QuestionScoring): number {
  if ("points" in s) return Math.max(0, ...s.points);
  if ("yes" in s) return Math.max(s.yes, s.no);
  return Math.max(0, ...s.steps.map((st) => st.points));
}

/** Ready-made questions, offered while the offer has none; their words come from the messages. */
const SUGGESTION_SHAPES: Omit<OfferQuestion, "label" | "options">[] = [
  { kind: "YES_NO", required: true, knockout: true, accepted: ["yes"] },
  { kind: "LONG_TEXT", required: false, knockout: false, accepted: [] },
  { kind: "NUMBER", required: true, knockout: false, accepted: [] },
  { kind: "CHOICE", required: true, knockout: false, accepted: [] },
  { kind: "YES_NO", required: true, knockout: false, accepted: [] },
  { kind: "YES_NO", required: true, knockout: false, accepted: [] },
  { kind: "SHORT_TEXT", required: false, knockout: false, accepted: [] },
];

export function suggestions(words: { label: string; options: string[] }[]): OfferQuestion[] {
  return SUGGESTION_SHAPES.map((shape, i) => ({ ...shape, ...words[i] }));
}

/** Why a question cannot be saved yet: a key of offers.questions.problem. */
export type QuestionProblem = "tooShort" | "twoAnswers" | "tickAccepted" | "allAccepted" | "expected" | "minimum" | "deadline";

export function blankQuestion(kind: QuestionKind = "YES_NO"): OfferQuestion {
  return {
    kind,
    label: "",
    options: kind === "CHOICE" ? ["", ""] : [],
    required: true,
    knockout: false,
    accepted: [],
  };
}

/** A question once its kind changes: what no longer applies is dropped. */
export function withKind(q: OfferQuestion, kind: QuestionKind): OfferQuestion {
  return {
    ...q,
    kind,
    options: kind === "CHOICE" ? (q.options.length >= 2 ? q.options : ["", ""]) : [],
    knockout: CAN_KNOCK_OUT.includes(kind) ? q.knockout : false,
    accepted: [],
    // Points belong to the answers of one kind.
    scoring: null,
  };
}

/** The questions as the server takes them: trimmed, blanks dropped, accepted answers that still exist. */
export function cleanQuestions(questions: OfferQuestion[]): OfferQuestion[] {
  return questions
    .map((q) => {
      const options = q.kind === "CHOICE" ? [...new Set(q.options.map((o) => o.trim()).filter(Boolean))] : [];
      // A free answer, a file or a recording never sets an application aside.
      const knockout = q.knockout && CAN_KNOCK_OUT.includes(q.kind);
      const accepted = !knockout ? [] : q.kind === "CHOICE" ? q.accepted.filter((a) => options.includes(a)) : q.accepted.slice(0, 1);
      return {
        ...q,
        label: q.label.trim(),
        options,
        knockout,
        accepted,
        required: knockout ? true : q.required,
        scoring: cleanScoring(q, options),
      };
    })
    .filter((q) => q.label.length > 0);
}

/** Why a question cannot be saved yet, in words; null when it can. */
export function questionProblem(q: OfferQuestion): QuestionProblem | null {
  const label = q.label.trim();
  if (label.length > 0 && label.length < 3) return "tooShort";
  if (!label) return null;
  if (q.kind === "CHOICE") {
    const options = new Set(q.options.map((o) => o.trim()).filter(Boolean));
    if (options.size < 2) return "twoAnswers";
    if (q.knockout) {
      const ok = q.accepted.filter((a) => options.has(a));
      if (ok.length === 0) return "tickAccepted";
      if (ok.length === options.size) return "allAccepted";
    }
  }
  if (q.kind === "YES_NO" && q.knockout && q.accepted.length === 0) return "expected";
  if (q.kind === "NUMBER" && q.knockout && !/^\d+([.,]\d{1,2})?$/.test(q.accepted[0] ?? "")) return "minimum";
  if (q.kind === "DATE" && q.knockout && !q.accepted[0]) return "deadline";
  return null;
}

/** « Ne remplit pas : Permis B », from the answers that failed. */
export function failedLabel(answers: ApplicantAnswer[]): string | null {
  const failed = answers.filter((a) => a.passed === false).map((a) => a.label.replace(/\s*\?$/, ""));
  return failed.length ? failed.join(" · ") : null;
}
