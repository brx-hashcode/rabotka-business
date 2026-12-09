"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { INTL_LOCALE } from "#/i18n/config";
import { fetchPracticeAudio } from "#/lib/api/interview-practice-controller";

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
const noSubscribe = () => () => {};

/** How a play() went: the recording, the browser's voice, or refused (no tap yet). */
export type VoiceStart = "audio" | "speech" | "blocked" | "none";

/**
 * A question said aloud: its recording, fetched ahead so playing starts at
 * once, else the browser's own voice (`synthetic`). `available` is false
 * where neither can speak: the question is on screen anyway.
 *
 * `element`: an audio element to play in (the conversation's, wired to an
 * analyser so the orb follows the voice); else one of its own. `onEnded`:
 * the question has been said (or could not be).
 */
export function useQuestionVoice({
  token,
  sessionId,
  index,
  text,
  language,
  element,
  onEnded,
}: Readonly<{
  token: string;
  sessionId: string;
  index: number;
  text: string;
  language: "fr" | "en";
  element?: HTMLAudioElement | null;
  onEnded?: () => void;
}>) {
  const queryKey = useMemo(() => ["interview-practice-audio", token, sessionId, index] as const, [token, sessionId, index]);
  const queryFn = useCallback(() => fetchPracticeAudio(token, sessionId, index), [token, sessionId, index]);
  return useSpokenAudio({ queryKey, queryFn, text, language, element, onEnded });
}

/**
 * Something said aloud from a recording the API makes (a question, the
 * debrief), else by the browser's voice reading `text`: fetched ahead,
 * played on demand, paused and resumed, stopped on leaving.
 */
export function useSpokenAudio({
  queryKey,
  queryFn,
  text,
  language,
  element,
  onEnded,
  enabled = true,
}: Readonly<{
  queryKey: readonly unknown[];
  /** The recording; null: none (404), the browser's voice reads `text`. */
  queryFn: () => Promise<Blob | null>;
  text: string;
  language: "fr" | "en";
  element?: HTMLAudioElement | null;
  onEnded?: () => void;
  enabled?: boolean;
}>) {
  const queryClient = useQueryClient();
  const audio = useQuery({ queryKey, queryFn, enabled, staleTime: Infinity, gcTime: 10 * 60 * 1000, retry: 1 });
  const [paused, setPaused] = useState(false);
  // How the current play is said: pausing and resuming differ.
  const how = useRef<"audio" | "speech" | null>(null);
  const speechWorks = useSyncExternalStore(noSubscribe, canSpeak, () => false);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const [synthetic, setSynthetic] = useState(false);
  const [failed, setFailed] = useState(false);
  const own = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const ended = useRef(onEnded);
  // Each play gets a number: a stopped one's late « ended » is ignored.
  const run = useRef(0);
  const safety = useRef<number | null>(null);
  // The shared element, held in a ref: it is played in, never re-rendered from.
  const shared = useRef<HTMLAudioElement | null>(element ?? null);
  useEffect(() => {
    ended.current = onEnded;
    shared.current = element ?? null;
  });

  const player = useCallback(() => {
    if (shared.current) return shared.current;
    own.current ??= new Audio();
    return own.current;
  }, []);

  const finish = useCallback((which: number) => {
    if (which !== run.current) return;
    run.current += 1;
    if (safety.current !== null) window.clearTimeout(safety.current);
    safety.current = null;
    setPlaying(false);
    setPaused(false);
    setSynthetic(false);
    how.current = null;
    ended.current?.();
  }, []);

  const stop = useCallback(() => {
    run.current += 1;
    if (safety.current !== null) window.clearTimeout(safety.current);
    safety.current = null;
    const p = shared.current ?? own.current;
    if (p) {
      p.onended = null;
      p.pause();
    }
    if (canSpeak()) window.speechSynthesis.cancel();
    setPlaying(false);
    setPaused(false);
    setSynthetic(false);
    how.current = null;
  }, []);

  // Another question, or the page left: silence, and the recording let go.
  useEffect(() => {
    const held = shared;
    const mine = own;
    const counter = run;
    const timer = safety;
    const made = url;
    return () => {
      counter.current += 1;
      if (timer.current !== null) window.clearTimeout(timer.current);
      const p = held.current ?? mine.current;
      if (p) {
        p.onended = null;
        p.pause();
      }
      if (canSpeak()) window.speechSynthesis.cancel();
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = null;
    };
  }, []);

  const speak = useCallback(
    (which: number): VoiceStart => {
      if (!canSpeak()) {
        setFailed(true);
        finish(which);
        return "none";
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = INTL_LOCALE[language];
      u.onend = () => finish(which);
      u.onerror = () => finish(which);
      // Some browsers never say « end »: past a generous reading time, it is over.
      safety.current = window.setTimeout(() => finish(which), 4000 + text.length * 90);
      how.current = "speech";
      setPlaying(true);
      setSynthetic(true);
      setPlayed(true);
      window.speechSynthesis.speak(u);
      return "speech";
    },
    [finish, language, text],
  );

  /**
   * Says the question. From a tap it always may; on its own (the next
   * question) the browser may refuse: « blocked », and a tap plays it.
   */
  const play = useCallback(async (into?: HTMLAudioElement): Promise<VoiceStart> => {
    // An element unlocked in this very tap: the render that passes it is still to come.
    if (into) shared.current = into;
    stop();
    setFailed(false);
    const which = run.current;
    // From the cache, not this render: the turn may call an earlier render's play.
    const blob = queryClient.getQueryData<Blob | null>(queryKey);
    if (!blob) return speak(which);
    url.current ??= URL.createObjectURL(blob);
    const p = player();
    if (p.src !== url.current) p.src = url.current;
    p.currentTime = 0;
    p.onended = () => finish(which);
    how.current = "audio";
    setPlaying(true);
    setPlayed(true);
    try {
      await p.play();
      return "audio";
    } catch (err) {
      setPlaying(false);
      if (err instanceof DOMException && err.name === "NotAllowedError") return "blocked";
      return speak(which);
    }
  }, [finish, player, queryClient, queryKey, speak, stop]);

  /** Holds the voice where it is (pause()); resume() goes on from there. */
  const pause = useCallback(() => {
    if (!how.current) return;
    if (how.current === "audio") (shared.current ?? own.current)?.pause();
    else if (canSpeak()) window.speechSynthesis.pause();
    // Paused speech must not be cut short by the reading-time guard.
    if (safety.current !== null) window.clearTimeout(safety.current);
    safety.current = null;
    setPlaying(false);
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    if (!how.current) return;
    const which = run.current;
    if (how.current === "audio") {
      void (shared.current ?? own.current)?.play().catch(() => {});
    } else if (canSpeak()) {
      window.speechSynthesis.resume();
      safety.current = window.setTimeout(() => finish(which), 4000 + text.length * 90);
    }
    setPaused(false);
    setPlaying(true);
  }, [finish, text]);

  /** Resolves once the recording is here, or known to be missing. */
  const ready = useCallback(
    () => queryClient.ensureQueryData({ queryKey, queryFn, staleTime: Infinity }).then(
      () => undefined,
      () => undefined,
    ),
    [queryClient, queryKey, queryFn],
  );

  return {
    /** Still fetching the recording. */
    loading: audio.isPending && audio.fetchStatus === "fetching",
    available: !!audio.data || speechWorks,
    playing,
    played,
    /** Said by the browser's voice: no level to follow. */
    synthetic,
    failed,
    paused,
    play,
    stop,
    pause,
    resume,
    ready,
  };
}
