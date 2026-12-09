"use client";

import { useEffect, useRef, type RefObject } from "react";

import { cn } from "#/lib/utils";

export type OrbMode = "speaking" | "listening" | "thinking" | "idle";

/**
 * The conversation's orb: Rabotka green, cloudy inside, swelling with the
 * sound — the question's voice, or the candidate's. `level` reads the sound
 * now (0–1); it is read each frame and written to `--orb-level` on the
 * element, so nothing re-renders per frame. With `onTap` the orb is a button
 * (« Touchez pour écouter » when the browser refused to play on its own).
 */
export function VoiceOrb({
  mode,
  level,
  onTap,
  tapLabel,
  size = "md",
  className,
}: Readonly<{
  mode: OrbMode;
  level: RefObject<(() => number) | null>;
  onTap?: () => void;
  tapLabel?: string;
  /** sm: the debrief's, small beside its buttons. */
  size?: "md" | "sm";
  className?: string;
}>) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const live = mode === "speaking" || mode === "listening";
    if (!live) {
      el.style.setProperty("--orb-level", "0");
      return;
    }
    let smooth = 0;
    let frame = 0;
    const tick = () => {
      const target = Math.max(0, Math.min(1, level.current?.() ?? 0));
      // Quick to rise, slower to fall: it breathes rather than flickers.
      smooth = target > smooth ? smooth * 0.4 + target * 0.6 : smooth * 0.85 + target * 0.15;
      el.style.setProperty("--orb-level", smooth.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, level]);

  const orb = (
    <div ref={ref} data-mode={mode} aria-hidden className={cn("practice-orb", size === "sm" && "practice-orb--sm")}>
      <div className="practice-orb__halo" />
      <div className="practice-orb__body">
        <div className="practice-orb__drift">
          <div className="practice-orb__cloud" />
        </div>
        <div className="practice-orb__drift practice-orb__drift--b">
          <div className="practice-orb__cloud practice-orb__cloud--b" />
        </div>
        <div className="practice-orb__shine" />
      </div>
    </div>
  );

  if (!onTap) return <div className={cn("flex justify-center", className)}>{orb}</div>;
  return (
    <button
      type="button"
      onClick={onTap}
      title={tapLabel}
      className={cn("relative mx-auto flex justify-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-whatsapp/40", className)}
    >
      {orb}
      <span className="absolute inset-0 flex items-center justify-center px-8 text-center font-semibold text-[#0f2414] text-lg">{tapLabel}</span>
    </button>
  );
}
