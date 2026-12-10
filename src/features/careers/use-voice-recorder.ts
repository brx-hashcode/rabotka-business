"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { audioExtension, canRecord, recordingType, VOICE_MAX_BYTES, VOICE_MAX_SECONDS } from "./voice-answer";

const noSubscribe = () => () => {};

/** Why there is no recording: the page says it in its own words. */
export type VoiceProblem = "denied" | "failed" | "tooBig" | "tooLong" | "empty";

/** A recording made or picked, with what plays it back (let go when replaced). */
export type VoiceTake = { file: File; url: string; seconds: number | null };

/**
 * The microphone while it records: released as soon as it stops, unless it
 * was lent (`external`): then its owner keeps it open for the next answer.
 */
type Live = {
  recorder: MediaRecorder;
  stream: MediaStream;
  context: AudioContext | null;
  timer: number;
  external: boolean;
  /** Thrown away when it stops (cancel()). */
  discard: boolean;
  /** When it began, moved on by each pause: its length never counts one. */
  started: number;
  /** Held by pause() since then; null: recording. */
  pausedAt: number | null;
};

/** A microphone already open (and its AudioContext), for several recordings in a row. */
export type OpenMicrophone = { stream: MediaStream; context: AudioContext | null };

function letGo(l: Live) {
  window.clearInterval(l.timer);
  if (l.external) return;
  for (const track of l.stream.getTracks()) track.stop();
  void l.context?.close().catch(() => {});
}

/**
 * Recording a voice answer of `maxSeconds` at most (it stops by itself
 * there), with the microphone's level for a waveform, or picking a file
 * where the browser cannot record or the microphone is refused (an in-app
 * browser, an old phone). The « Réponse vocale » of the careers page and the
 * interview practice both use it; each says the states in its own words.
 */
export function useVoiceRecorder({
  fileName,
  maxSeconds = VOICE_MAX_SECONDS,
  maxBytes = VOICE_MAX_BYTES,
  onTake,
}: Readonly<{
  /** The file's name, without its extension. */
  fileName: string;
  maxSeconds?: number;
  maxBytes?: number;
  /** Called with each new recording, and null once it is removed. */
  onTake?: (take: VoiceTake | null) => void;
}>) {
  const supported = useSyncExternalStore(noSubscribe, canRecord, () => false);
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const [take, setTake] = useState<VoiceTake | null>(null);
  const live = useRef<Live | null>(null);
  const takeUrl = useRef<string | null>(null);
  // The latest of each, for the recorder's callbacks made at an earlier render.
  const onTakeRef = useRef(onTake);
  const settings = useRef({ fileName, maxSeconds, maxBytes });
  useEffect(() => {
    onTakeRef.current = onTake;
    settings.current = { fileName, maxSeconds, maxBytes };
  });

  const release = useCallback(() => {
    const l = live.current;
    if (!l) return;
    live.current = null;
    letGo(l);
    setAnalyser(null);
  }, []);

  // Leaving the page: the microphone and the playback go with it.
  useEffect(() => {
    const held = live;
    const played = takeUrl;
    return () => {
      const l = held.current;
      if (l) {
        held.current = null;
        l.recorder.onstop = null;
        if (l.recorder.state !== "inactive") l.recorder.stop();
        letGo(l);
      }
      if (played.current) URL.revokeObjectURL(played.current);
    };
  }, []);

  const show = useCallback((file: File | null, length: number | null) => {
    if (takeUrl.current) URL.revokeObjectURL(takeUrl.current);
    takeUrl.current = file ? URL.createObjectURL(file) : null;
    const next = file && takeUrl.current ? { file, url: takeUrl.current, seconds: length } : null;
    setTake(next);
    onTakeRef.current?.(next);
  }, []);

  const stop = useCallback(() => {
    const l = live.current;
    if (l && l.recorder.state !== "inactive") l.recorder.stop();
  }, []);

  /** `open`: record from a microphone already open, and leave it open. */
  const record = useCallback(async (open?: OpenMicrophone) => {
    setProblem(null);
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = open?.stream ?? (await navigator.mediaDevices.getUserMedia({ audio: true }));
    } catch (err) {
      setPhase("idle");
      setProblem(err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError") ? "denied" : "failed");
      return;
    }
    const external = !!open;
    const { maxSeconds: max } = settings.current;
    try {
      const type = recordingType((x) => MediaRecorder.isTypeSupported(x));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      // This recording's own entry: a newer one may have started when it stops.
      let entry: Live | null = null;
      recorder.onstop = () => {
        const at = entry?.pausedAt ?? Date.now();
        const length = Math.min(max, (at - (entry?.started ?? at)) / 1000);
        if (entry && live.current === entry) {
          release();
          setPhase("idle");
        }
        if (!entry || entry.discard) return;
        const mime = recorder.mimeType || type || chunks[0]?.type || "audio/webm";
        const blob = new Blob(chunks, { type: mime });
        if (blob.size === 0) return setProblem("empty");
        if (blob.size > settings.current.maxBytes) return setProblem("tooBig");
        show(new File([blob], `${settings.current.fileName}.${audioExtension(mime)}`, { type: mime }), length);
      };
      // The level, for the waveform; recording goes on without it.
      let context: AudioContext | null = open?.context ?? null;
      try {
        context ??= new AudioContext();
        const node = context.createAnalyser();
        node.fftSize = 1024;
        node.smoothingTimeConstant = 0.6;
        context.createMediaStreamSource(stream).connect(node);
        setAnalyser(node);
      } catch {
        context = open?.context ?? null;
      }
      const timer = window.setInterval(() => {
        // Held: the clock stands still.
        if (!entry || entry.pausedAt !== null) return;
        const elapsed = (Date.now() - entry.started) / 1000;
        setSeconds(elapsed);
        if (elapsed >= max) stop();
      }, 250);
      entry = { recorder, stream, context, timer, external, discard: false, started: Date.now(), pausedAt: null };
      live.current = entry;
      setSeconds(0);
      recorder.start(1000);
      setPhase("recording");
    } catch {
      if (!external) for (const track of stream.getTracks()) track.stop();
      release();
      setPhase("idle");
      setProblem("failed");
    }
  }, [release, show, stop]);

  /** A recording made elsewhere: checked for size and, when the browser can tell, length. */
  const pick = useCallback(
    (picked: File | undefined) => {
      if (!picked) return;
      if (picked.size > settings.current.maxBytes) return setProblem("tooBig");
      setProblem(null);
      const url = URL.createObjectURL(picked);
      const probe = new Audio();
      const done = (length: number | null) => {
        URL.revokeObjectURL(url);
        if (length !== null && length > settings.current.maxSeconds + 1) return setProblem("tooLong");
        show(picked, length);
      };
      probe.preload = "metadata";
      probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) ? probe.duration : null);
      // Not readable here (an iPhone's .m4a on an old browser…): the server checks it.
      probe.onerror = () => done(null);
      probe.src = url;
    },
    [show],
  );

  /** Stops recording and throws the recording away (« Recommencer ma réponse », nothing heard). */
  const cancel = useCallback(() => {
    const l = live.current;
    if (!l) return;
    l.discard = true;
    release();
    setPhase("idle");
    if (l.recorder.state !== "inactive") l.recorder.stop();
  }, [release]);

  /**
   * Holds the recording where it is (the practice's « Pause »); true when it
   * could, false where the browser cannot pause one (then nothing changed).
   */
  const pause = useCallback(() => {
    const l = live.current;
    if (!l || l.recorder.state !== "recording" || typeof l.recorder.pause !== "function") return false;
    l.recorder.pause();
    l.pausedAt = Date.now();
    return true;
  }, []);

  /**
   * Goes on with a held recording, the pause left out of its length; false
   * when there is none, or its microphone went away meanwhile (a phone may
   * cut it while the app is in the background).
   */
  const resume = useCallback(() => {
    const l = live.current;
    if (!l || l.pausedAt === null || l.recorder.state !== "paused") return false;
    if (!l.stream.getAudioTracks().some((t) => t.readyState === "live")) return false;
    l.started += Date.now() - l.pausedAt;
    l.pausedAt = null;
    l.recorder.resume();
    return true;
  }, []);

  /** The recording removed. */
  const clear = useCallback(() => show(null, null), [show]);

  /** « Recommencer »: the recording removed, a new one started. */
  const restart = useCallback(() => {
    show(null, null);
    void record();
  }, [record, show]);

  return {
    /** Whether this browser can record at all. */
    supported,
    phase,
    /** Seconds recorded so far. */
    seconds,
    /** The microphone's level, for LiveWaveform. */
    analyser,
    problem,
    take,
    /** Recording is out of reach (unsupported, or the microphone refused): a file stands in. */
    fallback: !supported || problem === "denied",
    record,
    stop,
    cancel,
    pause,
    resume,
    pick,
    clear,
    restart,
  };
}
