import { describe, expect, it } from "vitest";

import { feedTurn, orbLevel, resumeTurn, rmsLevel, startTurn, TURN, voiceThreshold, type TurnEnd, type TurnState } from "./turn-taking";

const QUIET = 0.004;
const VOICE = 0.12;

/** Feeds `level` every 50 ms from `from` to `to`; the first end, and when. */
function run(state: TurnState, from: number, to: number, level: (t: number) => number) {
  let s = state;
  for (let t = from; t <= to; t += 50) {
    const r = feedTurn(s, level(t), t);
    s = r.state;
    if (r.end) return { state: s, end: r.end as TurnEnd, at: t };
  }
  return { state: s, end: null, at: to };
}

describe("voiceThreshold", () => {
  it("sits above the room's noise, never below the minimum", () => {
    expect(voiceThreshold(0)).toBe(TURN.minThreshold);
    expect(voiceThreshold(0.02)).toBeCloseTo(0.05);
  });

  it("caps a floor measured while someone was already speaking", () => {
    expect(voiceThreshold(0.3)).toBeCloseTo(TURN.maxFloor * TURN.floorFactor);
  });
});

describe("feedTurn", () => {
  it("measures the room during the first 300 ms, then sets the threshold", () => {
    let s = startTurn(0);
    for (let t = 50; t < 300; t += 50) s = feedTurn(s, 0.02, t).state;
    expect(s.threshold).toBeNull();
    s = feedTurn(s, 0.02, 300).state;
    expect(s.threshold).toBeCloseTo(0.05);
  });

  it("ends 2.5 s after the voice stops, once 2 s were spoken", () => {
    // Speaks from 0.5 s to 4 s, then silence.
    const r = run(startTurn(0), 50, 20_000, (t) => (t >= 500 && t < 4000 ? VOICE : QUIET));
    expect(r.end).toBe("spoke");
    expect(r.at).toBeGreaterThanOrEqual(3950 + TURN.silenceMs);
    expect(r.at).toBeLessThan(4000 + TURN.silenceMs + 100);
  });

  it("does not end on a pause before 2 s of speech", () => {
    // One second of voice, a 5 s pause to think, then more.
    const r = run(startTurn(0), 50, 9000, (t) => ((t >= 500 && t < 1500) || t >= 6500 ? VOICE : QUIET));
    expect(r.end).toBeNull();
  });

  it("says nothing was heard after 20 s of silence", () => {
    const r = run(startTurn(0), 50, 30_000, () => QUIET);
    expect(r.end).toBe("nothing");
    expect(r.at).toBeGreaterThanOrEqual(TURN.nothingMs);
    expect(r.at).toBeLessThan(TURN.nothingMs + 100);
  });

  it("keeps a short answer followed by a long silence", () => {
    // « Oui, tout à fait. »: one second, then nothing.
    const r = run(startTurn(0), 50, 30_000, (t) => (t >= 500 && t < 1500 ? VOICE : QUIET));
    expect(r.end).toBe("spoke");
  });

  it("stops at 2 minutes while still speaking", () => {
    const r = run(startTurn(0), 50, 130_000, () => VOICE);
    expect(r.end).toBe("max");
    expect(r.at).toBe(TURN.maxMs);
  });

  it("does not count a long gap between readings as speech", () => {
    let s = feedTurn(startTurn(0), QUIET, 350).state;
    s = feedTurn(s, VOICE, 5000).state;
    expect(s.voicedMs).toBe(250);
  });

  it("hears a voice in a noisy room only above its noise", () => {
    // A room at 0.03: 0.06 is noise rising, not voice; 0.15 is voice.
    let s = startTurn(0);
    for (let t = 50; t <= 300; t += 50) s = feedTurn(s, 0.03, t).state;
    expect(feedTurn(s, 0.06, 350).voice).toBe(false);
    expect(feedTurn(s, 0.15, 350).voice).toBe(true);
  });
});

describe("rmsLevel and orbLevel", () => {
  it("is 0 for silence and 1 for a full-scale square wave", () => {
    expect(rmsLevel(new Uint8Array([128, 128, 128]))).toBe(0);
    expect(rmsLevel(new Uint8Array([0, 0, 0, 0]))).toBe(1);
    expect(rmsLevel(new Uint8Array([]))).toBe(0);
  });

  it("lifts speech levels for the orb, capped at 1", () => {
    expect(orbLevel(0.1)).toBeCloseTo(0.5);
    expect(orbLevel(0.5)).toBe(1);
  });
});

describe("resumeTurn", () => {
  it("takes a pause as neither silence nor length: the answer goes on", () => {
    // Spoke 3 s, then a minute of « Pause ».
    let s = startTurn(0);
    for (let t = 50; t <= 300; t += 50) s = feedTurn(s, QUIET, t).state;
    for (let t = 350; t <= 3300; t += 50) s = feedTurn(s, VOICE, t).state;
    // Without it, the minute reads as the end of the answer.
    expect(feedTurn(s, QUIET, 63_300).end).toBe("spoke");
    const back = resumeTurn(s, 60_000);
    const after = feedTurn(back, QUIET, 63_400);
    expect(after.end).toBeNull();
    expect(after.state.voicedMs).toBe(s.voicedMs);
  });

  it("keeps the 20 s with nothing said from counting the pause", () => {
    let s = startTurn(0);
    for (let t = 50; t <= 5000; t += 50) s = feedTurn(s, QUIET, t).state;
    expect(feedTurn(resumeTurn(s, 30_000), QUIET, 35_050).end).toBeNull();
  });
});
