import { describe, expect, it } from "vitest";

import { leaveWarning, remainingText, unanswered } from "./test-timer";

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

describe("leaving the test page", () => {
  it("warns once after the first departure, until it is read", () => {
    expect(leaveWarning(0, 2, 0)).toBe(false);
    expect(leaveWarning(1, 2, 0)).toBe(true);
    expect(leaveWarning(1, 2, 1)).toBe(false);
  });

  it("does not warn once leaving has ended the test", () => {
    expect(leaveWarning(2, 2, 1)).toBe(false);
  });
});
