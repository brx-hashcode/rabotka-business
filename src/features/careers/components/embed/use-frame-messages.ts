"use client";

import { useCallback, useEffect, type RefObject } from "react";

import { EMBED_HEIGHT_MESSAGE, EMBED_SCROLL_MESSAGE } from "../../embed";

const framed = () => typeof window !== "undefined" && window.parent !== window;

/**
 * The list talks to the page that frames it (public/embed.js): its height
 * as it changes, so the frame never scrolls; and a point to bring into view
 * when an offer opens or closes, since the frame itself can't scroll there.
 * Outside a frame, both are no-ops.
 */
export function useFrameMessages(ref: RefObject<HTMLElement | null>, slug: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !framed()) return;
    const tell = () =>
      window.parent.postMessage({ type: EMBED_HEIGHT_MESSAGE, slug, height: Math.ceil(el.getBoundingClientRect().height) }, "*");
    tell();
    const observer = new ResizeObserver(tell);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, slug]);

  /** `top`: px from the top of the list. */
  return useCallback(
    (top: number) => {
      if (framed()) window.parent.postMessage({ type: EMBED_SCROLL_MESSAGE, slug, top: Math.max(0, Math.round(top)) }, "*");
    },
    [slug],
  );
}
