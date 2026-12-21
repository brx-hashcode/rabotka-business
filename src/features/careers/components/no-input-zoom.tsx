"use client";

import { useEffect } from "react";

/** iPhone and iPad, including iPadOS that reports itself as a Mac. */
function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Stops Safari on iPhone from zooming into a field when it is tapped, which
 * leaves the form zoomed in after typing.
 *
 * The fields are already 16px on phones (below that Safari zooms), but it
 * still zooms in landscape and on iPad, where they drop to 15px, and on any
 * field that ends up smaller. `maximum-scale=1` stops that zoom; iOS ignores it
 * for pinching, so people can still zoom in by hand. iOS only: Android
 * Chrome would honour it and block pinch zoom.
 */
export function NoInputZoom() {
  useEffect(() => {
    if (!isIos()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const before = meta.content;
    if (/maximum-scale/.test(before)) return;
    meta.content = `${before}, maximum-scale=1`;
    return () => {
      meta.content = before;
    };
  }, []);
  return null;
}
