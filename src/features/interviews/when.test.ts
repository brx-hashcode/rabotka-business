import { describe, expect, it } from "vitest";

import { whenParts } from "./when";

describe("whenParts", () => {
  const iso = "2026-12-11T12:00:00.000Z";

  it("starts the date with a capital, keeps it lower case inline in French", () => {
    const fr = whenParts(iso, "fr");
    expect(fr.date.charAt(0)).toBe(fr.date.charAt(0).toUpperCase());
    expect(fr.dateInline).toMatch(/^[a-z]/);
    expect(fr.date).toContain("2026");
  });

  it("can leave the year out", () => {
    expect(whenParts(iso, "en", { year: false }).date).not.toContain("2026");
  });

  it("writes English weekdays with a capital everywhere", () => {
    expect(whenParts(iso, "en").dateInline).toMatch(/^[A-Z]/);
  });
});
