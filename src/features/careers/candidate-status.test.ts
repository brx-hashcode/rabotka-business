import { describe, expect, it } from "vitest";

import { sortInterviews, statusStep, statusTone } from "./candidate-status";

describe("statusStep", () => {
  it("moves through received, review, then an answer of any kind", () => {
    expect(statusStep("RECEIVED")).toBe(0);
    expect(statusStep("REVIEWING")).toBe(1);
    for (const s of ["RETAINED", "NOT_RETAINED", "CLOSED", "WITHDRAWN"] as const) expect(statusStep(s)).toBe(2);
  });
});

describe("statusTone", () => {
  it("only a hire reads as good news", () => {
    expect(statusTone("RETAINED")).toBe("good");
    expect(statusTone("REVIEWING")).toBe("open");
    expect(statusTone("NOT_RETAINED")).toBe("ended");
    expect(statusTone("WITHDRAWN")).toBe("ended");
  });
});

describe("sortInterviews", () => {
  const at = (iso: string) => ({ startsAt: iso, durationMinutes: 30, mode: "VIDEO" as const, location: null, status: "CONFIRMED" as const });
  const now = new Date("2026-12-07T12:00:00Z").getTime();

  it("puts the coming ones first, soonest first, then the past ones", () => {
    const sorted = sortInterviews([at("2026-12-01T10:00:00Z"), at("2026-12-20T10:00:00Z"), at("2026-12-09T10:00:00Z"), at("2026-12-03T10:00:00Z")], now);
    expect(sorted.map((i) => [i.startsAt.slice(0, 10), i.past])).toEqual([
      ["2026-12-09", false],
      ["2026-12-20", false],
      ["2026-12-03", true],
      ["2026-12-01", true],
    ]);
  });

  it("counts one under way as still to come", () => {
    expect(sortInterviews([at("2026-12-07T11:45:00Z")], now)[0].past).toBe(false);
  });
});
