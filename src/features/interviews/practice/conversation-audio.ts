"use client";

import type { OpenMicrophone } from "#/features/careers/use-voice-recorder";
import { canRecord } from "#/features/careers/voice-answer";
import { rmsLevel } from "./turn-taking";

/**
 * A tenth of a second of silence (8 kHz, 8-bit WAV): played in the tap, it
 * lets the element play the questions later on its own.
 */
function silentWav(): string {
  const n = 800;
  const bytes = new Uint8Array(44 + n);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + n, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, n, true);
  bytes.fill(0x80, 44);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/**
 * Sound that may play on its own later: an AudioContext and an audio element
 * wired to an analyser (so the orb follows the voice), unlocked by a tap.
 */
export type Sound = {
  context: AudioContext | null;
  element: HTMLAudioElement;
  /** The level of what the element plays; null where it cannot be measured. */
  voice: AnalyserNode | null;
};

/**
 * What a hands-free session needs, opened in the candidate's one tap
 * (browsers allow sound and the microphone only from one): the sound, and
 * the microphone, open for the whole session.
 */
export type Conversation = Sound & {
  mic: OpenMicrophone | null;
  micLevel: AnalyserNode | null;
  /** Why there is no microphone: the manual screen takes over. */
  micProblem: "denied" | "failed" | "unsupported" | null;
};

function analyser(context: AudioContext): AnalyserNode {
  const node = context.createAnalyser();
  node.fftSize = 1024;
  node.smoothingTimeConstant = 0.5;
  return node;
}

/** Must be called from a tap: the context resumed, the element played once, the browser's voice woken. */
export function openSound(): Sound {
  let context: AudioContext | null = null;
  try {
    context = new AudioContext();
    void context.resume().catch(() => {});
  } catch {
    context = null;
  }
  const element = new Audio();
  element.preload = "auto";
  element.src = silentWav();
  void element.play().catch(() => {});
  // The browser's voice too wants a first word from a tap (iPhone).
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      const u = new SpeechSynthesisUtterance("");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    } catch {
      // No voice: the recording, or the text, stand in.
    }
  }
  let voice: AnalyserNode | null = null;
  if (context) {
    try {
      voice = analyser(context);
      context.createMediaElementSource(element).connect(voice);
      voice.connect(context.destination);
    } catch {
      voice = null;
    }
  }
  return { context, element, voice };
}

/**
 * Must be called from the tap itself: everything that needs the gesture
 * (the sound, asking for the microphone) starts before the first await.
 */
export function openConversation(): Promise<Conversation> {
  const sound = openSound();
  const { context } = sound;
  const asked = canRecord()
    ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    : Promise.reject(new DOMException("unsupported", "NotSupportedError"));

  return asked.then(
    (stream): Conversation => {
      let micLevel: AnalyserNode | null = null;
      if (context) {
        try {
          micLevel = analyser(context);
          context.createMediaStreamSource(stream).connect(micLevel);
        } catch {
          micLevel = null;
        }
      }
      return { ...sound, mic: { stream, context }, micLevel, micProblem: null };
    },
    (err: unknown): Conversation => {
      const name = err instanceof DOMException ? err.name : "";
      const micProblem =
        name === "NotSupportedError" ? "unsupported" : name === "NotAllowedError" || name === "SecurityError" ? "denied" : "failed";
      return { ...sound, mic: null, micLevel: null, micProblem };
    },
  );
}

/** The microphone released (the answers are all in); the sound stays, for the debrief. */
export function closeMicrophone(c: Conversation | null) {
  for (const track of c?.mic?.stream.getTracks() ?? []) track.stop();
}

/** The sound stopped and its context closed. */
export function closeSound(s: Sound | null) {
  if (!s) return;
  s.element.pause();
  s.element.removeAttribute("src");
  void s.context?.close().catch(() => {});
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Everything released: the microphone, the sound. */
export function closeConversation(c: Conversation | null) {
  closeMicrophone(c);
  closeSound(c);
}

/** A reader of an analyser's level (RMS, 0–1), reusing one buffer. */
export function levelReader(node: AnalyserNode | null): () => number {
  if (!node) return () => 0;
  const samples = new Uint8Array(node.fftSize);
  return () => {
    node.getByteTimeDomainData(samples);
    return rmsLevel(samples);
  };
}
