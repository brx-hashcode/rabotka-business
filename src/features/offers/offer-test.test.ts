import { describe, expect, it } from "vitest";

import type { TestQuestion } from "#/lib/api/practical-test-controller";

import { answerText, blankDraft, draftProblem, fromDraft, readNumber, rightAnswerText, toDraft, withoutOption, withTestKind } from "./offer-test";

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
    expect(answerText(choice, "2", "Oui", "Non")).toBe("Continuer");
    expect(answerText({ kind: "YES_NO", label: "?", correct: "yes", points: 1 }, "no", "Oui", "Non")).toBe("Non");
    expect(answerText(choice, null, "Oui", "Non")).toBeNull();
  });
});
