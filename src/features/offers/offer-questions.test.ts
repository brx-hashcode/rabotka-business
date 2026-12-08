import type { OfferQuestion } from "#/lib/api/offer-controller";
import { describe, expect, it } from "vitest";

import { blankQuestion, cleanQuestions, failedLabel, questionProblem, withKind, maxOf, points, startScoring } from "./offer-questions";

describe("offer questions", () => {
  it("drops what a new kind does not use", () => {
    const q = { ...blankQuestion("CHOICE"), label: "Langue", options: ["A", "B"], knockout: true, accepted: ["A"] };
    expect(withKind(q, "YES_NO")).toMatchObject({ options: [], accepted: [], knockout: true });
    expect(withKind(q, "SHORT_TEXT")).toMatchObject({ knockout: false });
  });

  it("cleans for the server, and keeps an « éliminatoire » question required", () => {
    const out = cleanQuestions([
      { ...blankQuestion("CHOICE"), label: " Langue ", options: [" Lingala", "Kituba", "", "Lingala"], knockout: true, accepted: ["Lingala", "Gone"], required: false },
      { ...blankQuestion(), label: "   " },
    ]);
    expect(out).toEqual([
      { kind: "CHOICE", label: "Langue", options: ["Lingala", "Kituba"], required: true, knockout: true, accepted: ["Lingala"], scoring: null },
    ]);
  });

  it("says what blocks a question", () => {
    expect(questionProblem({ ...blankQuestion("CHOICE"), label: "Langue", options: ["A", ""] })).toBe("twoAnswers");
    expect(questionProblem({ ...blankQuestion("CHOICE"), label: "Langue", options: ["A", "B"], knockout: true, accepted: ["A", "B"] })).toBe("allAccepted");
    expect(questionProblem({ ...blankQuestion(), label: "Permis ?", knockout: true })).toBe("expected");
    expect(questionProblem({ ...blankQuestion(), label: "Permis B ?", knockout: true, accepted: ["yes"] })).toBeNull();
  });

  it("names the criteria a candidate does not meet", () => {
    expect(
      failedLabel([
        { label: "Avez-vous le permis B ?", kind: "YES_NO", value: "Non", passed: false },
        { label: "Langue", kind: "CHOICE", value: "Lingala", passed: true },
      ]),
    ).toBe("Avez-vous le permis B");
    expect(failedLabel([])).toBeNull();
  });
});

describe("numbers, dates and long answers", () => {
  const base = { label: "Années d'expérience", options: [], required: true, knockout: true, accepted: [] as string[] };

  it("asks for the minimum of an « éliminatoire » number", () => {
    expect(questionProblem({ ...base, kind: "NUMBER" })).toBe("minimum");
    expect(questionProblem({ ...base, kind: "NUMBER", accepted: ["2,5"] })).toBeNull();
  });

  it("asks for the latest date of an « éliminatoire » date", () => {
    expect(questionProblem({ ...base, kind: "DATE" })).toBe("deadline");
    expect(questionProblem({ ...base, kind: "DATE", accepted: ["2026-12-01"] })).toBeNull();
  });

  it("drops « éliminatoire » when a question becomes a free answer", () => {
    expect(withKind({ ...base, kind: "NUMBER", accepted: ["3"] }, "LONG_TEXT")).toMatchObject({ knockout: false, accepted: [] });
  });

  it("never scores nor knocks out a « Réponse vocale »", () => {
    const scored: OfferQuestion = { ...base, kind: "YES_NO", accepted: ["yes"], scoring: { yes: 5, no: 0 } };
    expect(withKind(scored, "VOICE")).toMatchObject({ knockout: false, accepted: [], scoring: null, options: [] });
    expect(startScoring({ ...base, kind: "VOICE" })).toBeNull();
    expect(cleanQuestions([{ ...base, kind: "VOICE", knockout: true, scoring: { yes: 5, no: 0 } }])).toEqual([
      { kind: "VOICE", label: "Années d'expérience", options: [], required: true, knockout: false, accepted: [], scoring: null },
    ]);
  });
});

describe("points on the answers", () => {
  const choice: OfferQuestion = {
    kind: "CHOICE",
    label: "Niveau en Excel",
    options: [" Débutant ", "", "Expert", "Moyen"],
    required: true,
    knockout: false,
    accepted: [],
    scoring: { points: [0, 7, 10, 5] },
  };

  it("starts from sensible points for each kind, and drops them when the kind changes", () => {
    expect(startScoring({ ...choice, kind: "YES_NO", options: [] })).toEqual({ yes: 5, no: 0 });
    expect(startScoring(choice)).toEqual({ points: [0, 0, 0, 0] });
    expect(withKind(choice, "YES_NO").scoring).toBeNull();
  });

  it("keeps one point per option kept, in order, for the server", () => {
    const [q] = cleanQuestions([choice]);
    expect(q.options).toEqual(["Débutant", "Expert", "Moyen"]);
    expect(q.scoring).toEqual({ points: [0, 10, 5] });
  });

  it("keeps only filled steps, clamps points, and drops a question worth nothing", () => {
    const years: OfferQuestion = {
      kind: "NUMBER",
      label: "Années d'expérience",
      options: [],
      required: true,
      knockout: false,
      accepted: [],
      scoring: {
        steps: [
          { min: "2,5", points: 15 },
          { min: "", points: 3 },
        ],
      },
    };
    expect(cleanQuestions([years])[0].scoring).toEqual({ steps: [{ min: 2.5, points: 10 }] });
    expect(cleanQuestions([{ ...years, scoring: { steps: [{ min: "3", points: 0 }] } }])[0].scoring).toBeNull();
    expect(points("4.6")).toBe(5);
    expect(points("abc")).toBe(0);
    expect(maxOf({ yes: 3, no: 8 })).toBe(8);
  });
});
