import { describe, expect, it } from "vitest";

import type { TestQuestion } from "#/lib/api/practical-test-controller";

import {
  answerText,
  attemptNotes,
  blankDraft,
  draftProblem,
  fromDraft,
  readNumber,
  rightAnswerText,
  askedCount,
  suggestionPlan,
  toDraft,
  withSuggestions,
  withoutOption,
  withTestKind,
} from "./offer-test";

const choice: TestQuestion = {
  kind: "CHOICE",
  label: "Que faire en cas de départ de feu ?",
  options: ["Ouvrir les fenêtres", "Donner l'alerte", "Continuer"],
  correct: [1],
  points: 4,
};

describe("offer test drafts", () => {
  it("round-trips every kind", () => {
    const questions: TestQuestion[] = [
      choice,
      { kind: "YES_NO", label: "Casque obligatoire ?", correct: "no", points: 2 },
      { kind: "NUMBER", label: "12 × 5 ?", min: 60, max: 60, points: 3 },
      { kind: "NUMBER", label: "Entre combien ?", min: 10, max: 12.5, points: 1 },
    ];
    expect(questions.map((q) => fromDraft(toDraft(q)))).toEqual(questions);
  });

  it("says what keeps a question from being saved", () => {
    expect(draftProblem(blankDraft("YES_NO"))).toBe("label");
    expect(draftProblem({ ...toDraft(choice), options: ["A", ""] })).toBe("options");
    expect(draftProblem({ ...toDraft(choice), options: ["A", "a", "B"] })).toBe("duplicate");
    expect(draftProblem({ ...toDraft(choice), correct: [] })).toBe("correct");
    expect(draftProblem({ ...toDraft(choice), correct: [0, 1, 2] })).toBe("allCorrect");
    expect(draftProblem({ ...blankDraft("NUMBER"), label: "Combien ?", min: "douze" })).toBe("number");
    expect(draftProblem({ ...blankDraft("NUMBER"), label: "Combien ?", min: "12", max: "10" })).toBe("range");
    expect(draftProblem({ ...blankDraft("NUMBER"), label: "Combien ?", min: "12,5" })).toBeNull();
    expect(draftProblem(toDraft(choice))).toBeNull();
  });

  it("keeps the right answers on their options when one is removed", () => {
    const d = { ...toDraft(choice), correct: [0, 2] };
    expect(withoutOption(d, 1)).toMatchObject({ options: ["Ouvrir les fenêtres", "Continuer"], correct: [0, 1] });
    expect(withoutOption(d, 0).correct).toEqual([1]);
  });

  it("keeps the label and points when the kind changes", () => {
    expect(withTestKind(toDraft(choice), "YES_NO")).toMatchObject({ kind: "YES_NO", label: choice.label, points: 4, options: ["", "", ""] });
  });

  it("reads numbers as people type them", () => {
    expect(readNumber("1 200")).toBe(1200);
    expect(readNumber("12,5")).toBe(12.5);
    expect(readNumber("")).toBeNull();
  });

  it("words the right answer and the candidate's", () => {
    const between = (a: string, b: string) => `${a} à ${b}`;
    expect(rightAnswerText(choice, "Oui", "Non", between)).toBe("Donner l'alerte");
    expect(rightAnswerText({ kind: "NUMBER", label: "?", min: 10, max: 12, points: 1 }, "Oui", "Non", between)).toBe("10 à 12");
    const fr = new Intl.NumberFormat("fr-FR").format;
    expect(rightAnswerText({ kind: "NUMBER", label: "?", min: 10_000_000, max: 10_000_000, points: 1 }, "Oui", "Non", between, fr)).toBe(
      fr(10_000_000),
    );
    expect(fr(10_000_000).replace(/\D/g, "")).toBe("10000000");
    expect(answerText(choice, "2", "Oui", "Non")).toBe("Continuer");
    expect(answerText({ kind: "YES_NO", label: "?", correct: "yes", points: 1 }, "no", "Oui", "Non")).toBe("Non");
    expect(answerText(choice, null, "Oui", "Non")).toBeNull();
  });
});

describe("« Suggérer d'autres questions »", () => {
  const q = (label: string): TestQuestion => ({ kind: "YES_NO", label, correct: "yes", points: 2 });

  it("replaces the loaded and suggested questions, keeping the recruiter's own", () => {
    const mine = { ...toDraft(q("Ma question ?")), edited: true };
    const drafts = [toDraft(q("Ancienne 1 ?")), mine, toDraft(q("Ancienne 2 ?")), blankDraft()];
    const next = withSuggestions(drafts, [q("Nouvelle 1 ?"), q("Nouvelle 2 ?")]);
    expect(next.map((d) => d.label)).toEqual(["Ma question ?", "Nouvelle 1 ?", "Nouvelle 2 ?"]);
    expect(next[1].edited).toBeUndefined();
  });

  it("asks for as many as it replaces, between 5 and 10, within the test's room", () => {
    const loaded = (n: number) => Array.from({ length: n }, (_, i) => toDraft(q(`Q${i} ?`)));
    expect(suggestionPlan([]).count).toBe(5);
    expect(suggestionPlan(loaded(8)).count).toBe(8);
    expect(suggestionPlan(loaded(14)).count).toBe(10);
    const full = Array.from({ length: 20 }, (_, i) => ({ ...toDraft(q(`M${i} ?`)), edited: true }));
    expect(suggestionPlan(full).count).toBe(0);
  });

  it("asks for the number the recruiter wrote, within 10 and the test's room", () => {
    const loaded = (n: number) => Array.from({ length: n }, (_, i) => toDraft(q(`Q${i} ?`)));
    expect(suggestionPlan(loaded(4), "generate 10 questions").count).toBe(10);
    expect(suggestionPlan(loaded(8), "trois questions").count).toBe(3);
    expect(suggestionPlan(loaded(4), "15 questions").count).toBe(10);
    const mine = Array.from({ length: 15 }, (_, i) => ({ ...toDraft(q(`M${i} ?`)), edited: true }));
    expect(suggestionPlan(mine, "génère 10 questions").count).toBe(5);
    expect(suggestionPlan(loaded(4), "niveau senior").count).toBe(5);
  });
});

describe("how many questions the recruiter's words ask for", () => {
  it.each([
    ["generate 10 questions", 10],
    ["Generate 10 questions about Excel", 10],
    ["dix questions", 10],
    ["Dix-huit questions.", 18],
    ["génère 8 questions sur Excel", 8],
    ["Fais-moi 6 questions de calcul", 6],
    ["propose huit questions", 8],
    ["8", 8],
    ["15 questions", 15],
    ["niveau senior, 12 questions", 12],
    ["I want twelve questions", 12],
  ])("reads « %s » as %i", (text, n) => {
    expect(askedCount(text)).toBe(n);
  });

  it.each([
    "niveau senior, deux questions de calcul",
    "niveau senior, droit pénal des affaires",
    "propose une liste de cas pratiques",
    "",
  ])("reads no number in « %s »", (text) => {
    expect(askedCount(text)).toBeNull();
  });
});

describe("what the team reads under a test's score", () => {
  it("says the candidate left the page when that ended it", () => {
    expect(attemptNotes("LEFT_PAGE", 2)).toEqual(["LEFT_PAGE"]);
  });

  it("says the time ran out, and how often they left", () => {
    expect(attemptNotes("TIME_UP", 1)).toEqual(["TIME_UP", "left"]);
    expect(attemptNotes("SUBMITTED", 1)).toEqual(["left"]);
    expect(attemptNotes("SUBMITTED", 0)).toEqual([]);
    expect(attemptNotes(null, 0)).toEqual([]);
  });
});
