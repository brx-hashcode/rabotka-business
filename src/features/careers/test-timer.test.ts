import { describe, expect, it } from "vitest";

import { remainingText, unanswered } from "./test-timer";

describe("test timer", () => {
  it("shows minutes and seconds, hours when there are", () => {
    expect(remainingText(725_000)).toBe("12:05");
    expect(remainingText(3_725_000)).toBe("1:02:05");
    expect(remainingText(400)).toBe("0:01");
    expect(remainingText(-5_000)).toBe("0:00");
  });

  it("counts the questions left blank", () => {
    expect(unanswered(["1", "", " ", "yes"])).toBe(2);
  });
});
