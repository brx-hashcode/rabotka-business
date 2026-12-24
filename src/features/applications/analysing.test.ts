import { describe, expect, it } from "vitest";

import { isAnalysing, isScoring } from "./analysing";

describe("isAnalysing", () => {
  it("is true while queued before any analysis shows", () => {
    expect(isAnalysing({ analysis: null, analysisQueued: true })).toBe(true);
  });

  it("is true while the analysis is under way", () => {
    expect(isAnalysing({ analysis: { status: "QUEUED" } as never, analysisQueued: false })).toBe(true);
  });

  it("is false once scored, failed, or never queued", () => {
    expect(isAnalysing({ analysis: { status: "SCORED" } as never })).toBe(false);
    expect(isAnalysing({ analysis: { status: "FAILED" } as never })).toBe(false);
    expect(isAnalysing({ analysis: null })).toBe(false);
  });
});

describe("isScoring", () => {
  it("waits for the score without AI too, which is not an analysis", () => {
    const a = { analysis: null, basicCvPending: true };
    expect(isScoring(a)).toBe(true);
    expect(isAnalysing(a)).toBe(false);
    expect(isScoring({ analysis: null, basicCvPending: false })).toBe(false);
  });
});
