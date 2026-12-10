"use client";

import { useRef, useState, type ClipboardEvent } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement;
export type PasteHandlers = Record<"onPaste" | "onCopy" | "onCut", (e: ClipboardEvent<Field>) => void>;

/** The share of an answer that was pasted, 0 to 100. */
export function pastedShare(pasted: number, value: string): number {
  return value.length === 0 ? 0 : Math.min(100, Math.round((100 * pasted) / value.length));
}

/**
 * « Rédaction à vérifier »: how many characters of each answer were pasted.
 * Counts only: what is pasted is never kept, nor sent.
 */
export function usePasted() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  /** Last copied from this form: their own words moved around, not a paste. */
  const own = useRef("");

  function took(e: ClipboardEvent<Field>) {
    const { value, selectionStart, selectionEnd } = e.currentTarget;
    own.current = value.slice(selectionStart ?? 0, selectionEnd ?? 0).trim();
  }

  return {
    counts,
    handlers: (id: string): PasteHandlers => ({
      onCopy: took,
      onCut: took,
      onPaste: (e) => {
        const text = e.clipboardData.getData("text").trim();
        if (!text || text === own.current) return;
        setCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + text.length }));
      },
    }),
    /** Never more pasted than there is left: deleted and rewritten, it is theirs. */
    changed: (id: string, value: string) =>
      setCounts((prev) => (prev[id] ? { ...prev, [id]: Math.min(prev[id], value.length) } : prev)),
  };
}
