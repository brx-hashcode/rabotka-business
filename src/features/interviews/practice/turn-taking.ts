/*
 * When the candidate has finished answering, heard from the microphone's
 * level alone (no transcription on the way). Pure: fed one level reading at
 * a time with its time, it says whether the answer is over and why.
 *
 * - The first CALIBRATE_MS measure the room: the threshold for « voice » is
 *   set above that noise, never below MIN_THRESHOLD.
 * - The answer ends after SILENCE_MS of silence, but only once MIN_SPEECH_MS
 *   of voice were heard (a pause to think does not cut it short).
 * - Nothing heard for NOTHING_MS (or barely a word): « Je n'ai rien
 *   entendu », and nothing is sent.
 * - At MAX_MS (2 minutes) it ends whatever happens.
 */

export type TurnConfig = {
  calibrateMs: number;
  silenceMs: number;
  minSpeechMs: number;
  nothingMs: number;
  maxMs: number;
  /** Less voice than this in all is « nothing heard ». */
  heardMs: number;
  minThreshold: number;
  /** The room's noise is never taken above this (someone already speaking while it was measured). */
  maxFloor: number;
  floorFactor: number;
  floorMargin: number;
};

export const TURN: TurnConfig = {
  calibrateMs: 300,
  silenceMs: 2500,
  minSpeechMs: 2000,
  nothingMs: 20_000,
  maxMs: 120_000,
  heardMs: 400,
  minThreshold: 0.015,
  maxFloor: 0.03,
  floorFactor: 2.5,
  floorMargin: 0.01,
};

/** Why the answer ended: spoken then silent, the 2 minutes reached, or nothing heard. */
export type TurnEnd = "spoke" | "max" | "nothing";

export type TurnState = {
  startedAt: number;
  lastAt: number;
  floorSum: number;
  floorCount: number;
  /** Set once the room is measured. */
  threshold: number | null;
  /** Voice heard so far, in ms. */
  voicedMs: number;
  lastVoiceAt: number | null;
};

export function startTurn(now: number): TurnState {
  return { startedAt: now, lastAt: now, floorSum: 0, floorCount: 0, threshold: null, voicedMs: 0, lastVoiceAt: null };
}

/**
 * The same turn after a pause of `pausedMs`: its clock moved on by the
 * pause, so the pause counts neither as silence (which would end it) nor
 * towards its 2 minutes. What was heard stays heard.
 */
export function resumeTurn(state: TurnState, pausedMs: number): TurnState {
  return {
    ...state,
    startedAt: state.startedAt + pausedMs,
    lastAt: state.lastAt + pausedMs,
    lastVoiceAt: state.lastVoiceAt === null ? null : state.lastVoiceAt + pausedMs,
  };
}

/** The threshold above the room's noise: `floor` is its mean level. */
export function voiceThreshold(floor: number, cfg: TurnConfig = TURN): number {
  const f = Math.min(Math.max(0, floor), cfg.maxFloor);
  return Math.max(cfg.minThreshold, f * cfg.floorFactor, f + cfg.floorMargin);
}

/**
 * One reading: `level` is the microphone's RMS (0–1) at `now` (ms).
 * `voice`: this reading is voice (for the screen); `end`: the answer is over.
 */
export function feedTurn(
  state: TurnState,
  level: number,
  now: number,
  cfg: TurnConfig = TURN,
): { state: TurnState; voice: boolean; end: TurnEnd | null } {
  // A tab in the background reads seldom: one gap never counts as long speech.
  const dt = Math.max(0, Math.min(now - state.lastAt, 250));
  const elapsed = now - state.startedAt;
  const s: TurnState = { ...state, lastAt: now };

  if (s.threshold === null && elapsed < cfg.calibrateMs) {
    s.floorSum += level;
    s.floorCount += 1;
    return { state: s, voice: false, end: null };
  }
  if (s.threshold === null) s.threshold = voiceThreshold(s.floorCount ? s.floorSum / s.floorCount : 0, cfg);

  const voice = level > s.threshold;
  if (voice) {
    s.voicedMs += dt;
    s.lastVoiceAt = now;
  }
  const heard = s.voicedMs >= cfg.heardMs;

  if (elapsed >= cfg.maxMs) return { state: s, voice, end: heard ? "max" : "nothing" };
  const quietFor = now - (s.lastVoiceAt ?? s.startedAt);
  if (s.voicedMs >= cfg.minSpeechMs && quietFor >= cfg.silenceMs) return { state: s, voice, end: "spoke" };
  if (s.voicedMs < cfg.minSpeechMs && quietFor >= cfg.nothingMs) return { state: s, voice, end: heard ? "spoke" : "nothing" };
  return { state: s, voice, end: null };
}

/** The RMS level (0–1) of an analyser's time-domain bytes (128 is silence). */
export function rmsLevel(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const v of samples) {
    const x = (v - 128) / 128;
    sum += x * x;
  }
  return Math.sqrt(sum / samples.length);
}

/** A level as the orb shows it: speech is quiet in RMS terms, so it is lifted. */
export function orbLevel(rms: number): number {
  return Math.min(1, rms * 5);
}
