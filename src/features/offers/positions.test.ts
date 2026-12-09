import { describe, expect, it } from "vitest";

import { filledCount, filledShare, isFull, validPositions } from "./positions";

describe("an offer's posts", () => {
  it("fills when the number is reached", () => {
    expect(isFull(1, 2)).toBe(false);
    expect(isFull(2, 2)).toBe(true);
    expect(filledShare(1, 4)).toBe(25);
    expect(filledShare(5, 4)).toBe(100);
    expect(filledCount(5, 4)).toBe(4);
  });

  it("never fills, and draws no bar, without a number", () => {
    expect(isFull(40, null)).toBe(false);
    expect(filledShare(3, null)).toBeNull();
    expect(filledCount(3, null)).toBe(3);
  });

  it("takes an empty field or a whole number from 1 to 100", () => {
    for (const v of ["", "  ", "1", "12", "100"]) expect(validPositions(v)).toBe(true);
    for (const v of ["0", "101", "1.5", "-2", "abc"]) expect(validPositions(v)).toBe(false);
  });
});
