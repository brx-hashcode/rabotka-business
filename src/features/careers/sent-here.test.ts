import { describe, expect, it } from "vitest";

import { markSentHere, wasSentHere } from "./sent-here";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("sent here", () => {
  it("remembers an application sent from this tab, for its offer only", () => {
    const tab = memory();
    expect(wasSentHere(tab, "the-green-world", "RBT-F6FR8")).toBe(false);
    markSentHere(tab, "the-green-world", "RBT-F6FR8");
    expect(wasSentHere(tab, "the-green-world", "RBT-F6FR8")).toBe(true);
    expect(wasSentHere(tab, "the-green-world", "RBT-OTHER")).toBe(false);
    expect(wasSentHere(tab, "another-company", "RBT-F6FR8")).toBe(false);
  });

  it("is not carried by a link: another browser never sees it sent", () => {
    const mine = memory();
    markSentHere(mine, "the-green-world", "RBT-F6FR8");
    expect(wasSentHere(memory(), "the-green-world", "RBT-F6FR8")).toBe(false);
  });

  it("never throws when the browser refuses its storage", () => {
    const refusing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => markSentHere(refusing, "s", "r")).not.toThrow();
    expect(wasSentHere(refusing, "s", "r")).toBe(false);
    expect(wasSentHere(null, "s", "r")).toBe(false);
  });
});
