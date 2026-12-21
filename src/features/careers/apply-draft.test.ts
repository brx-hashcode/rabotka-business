import { describe, expect, it } from "vitest";

import { clearDraft, readDraft, writeDraft, type ApplyDraft } from "./apply-draft";

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const draft: ApplyDraft = {
  details: { firstName: "Awa", lastName: "Ngoma", email: "awa@example.com", phone: "06 123 45 67" },
  country: "CG",
  answers: { q1: "yes", q2: "Parce que" },
  consent: true,
  keep: false,
};

describe("apply draft", () => {
  it("gives back what was typed, for that offer only", () => {
    const store = memory();
    writeDraft(store, "acme", "RBT-1", draft);
    expect(readDraft(store, "acme", "RBT-1")).toEqual(draft);
    expect(readDraft(store, "acme", "RBT-2")).toBeNull();
  });

  it("keeps nothing for an empty form, and forgets once sent", () => {
    const store = memory();
    writeDraft(store, "acme", "RBT-1", draft);
    writeDraft(store, "acme", "RBT-1", {
      details: { firstName: " ", lastName: "", email: "", phone: "" },
      country: null,
      answers: {},
      consent: false,
      keep: false,
    });
    expect(store.data.size).toBe(0);
    writeDraft(store, "acme", "RBT-1", draft);
    clearDraft(store, "acme", "RBT-1");
    expect(readDraft(store, "acme", "RBT-1")).toBeNull();
  });

  it("reads a damaged or foreign value as no draft, field by field", () => {
    const store = memory();
    store.setItem("careers-draft:acme:RBT-1", "{not json");
    expect(readDraft(store, "acme", "RBT-1")).toBeNull();
    store.setItem(
      "careers-draft:acme:RBT-1",
      JSON.stringify({ details: { firstName: 3, email: "a@b.c" }, country: "congo", answers: { q1: 1, q2: "ok" }, consent: "yes" }),
    );
    expect(readDraft(store, "acme", "RBT-1")).toEqual({
      details: { firstName: "", lastName: "", email: "a@b.c", phone: "" },
      country: null,
      answers: { q2: "ok" },
      consent: false,
      keep: false,
    });
  });

  it("works without storage (private browsing)", () => {
    expect(readDraft(null, "acme", "RBT-1")).toBeNull();
    expect(() => writeDraft(null, "acme", "RBT-1", draft)).not.toThrow();
  });
});
