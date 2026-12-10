"use client";

import { useEffect, useRef } from "react";

import { cn } from "#/lib/utils";

const BAR = 3;
const GAP = 2;
const STEP = BAR + GAP;
/** A new bar every this many ms: the waveform's scrolling speed. */
const TICK = 50;

/**
 * The voice as a live waveform (as on ElevenLabs): rounded bars scrolling
 * right to left, as tall as the microphone's level, fading out on the left.
 * Drawn on a canvas each frame, with no render per frame.
 */
export function LiveWaveform({ analyser, className }: Readonly<{ analyser: AnalyserNode | null; className?: string }>) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const color = getComputedStyle(canvas).color;
    const samples = analyser ? new Uint8Array(analyser.fftSize) : null;
    const levels: number[] = [];
    let smooth = 0;
    let last = performance.now();
    let frame = 0;

    const level = (t: number) => {
      if (!analyser || !samples) return 0.05 + 0.04 * Math.sin(t / 260);
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) {
        const x = (v - 128) / 128;
        sum += x * x;
      }
      // Speech is quiet in RMS terms: lifted, then eased so bars don't flicker.
      const raw = Math.min(1, Math.sqrt(sum / samples.length) * 5);
      smooth = smooth * 0.35 + raw * 0.65;
      return smooth;
    };

    const draw = (t: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      while (t - last >= TICK) {
        last += TICK;
        levels.push(level(t));
        const max = Math.ceil(w / STEP) + 2;
        if (levels.length > max) levels.splice(0, levels.length - max);
      }
      const shift = ((t - last) / TICK) * STEP;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let i = 0; i < levels.length; i++) {
        const x = w - (levels.length - i) * STEP - shift;
        if (x < -BAR) continue;
        const v = levels[i] ?? 0;
        const bh = Math.max(BAR, v * (h - 2));
        // Faded on the left quarter, full on the right where the voice comes in.
        ctx.globalAlpha = Math.max(0, Math.min(1, x / (w * 0.3))) * (v < 0.06 ? 0.45 : 1);
        ctx.beginPath();
        ctx.roundRect(x, (h - bh) / 2, BAR, bh, BAR / 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [analyser]);
  return <canvas ref={ref} aria-hidden className={cn("h-9 min-w-0 flex-1 text-whatsapp", className)} />;
}
