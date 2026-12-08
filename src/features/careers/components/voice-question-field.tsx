"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { IconMicrophone, IconPlayerStopFilled, IconRefresh, IconUpload, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { LiveWaveform } from "#/components/live-waveform";
import { useWhyNot } from "#/lib/use-why-not";
import type { CareersQuestion } from "#/lib/api/careers-controller";
import { audioExtension, canRecord, clock, recordingType, VOICE_MAX_BYTES, VOICE_MAX_SECONDS } from "../voice-answer";

const noSubscribe = () => () => {};

type Problem = "denied" | "failed" | "tooBig" | "tooLong" | "empty";

/** The microphone while it records: released as soon as it stops. */
type Live = { recorder: MediaRecorder; stream: MediaStream; context: AudioContext | null; timer: number };

function letGo(l: Live) {
  window.clearInterval(l.timer);
  for (const track of l.stream.getTracks()) track.stop();
  void l.context?.close().catch(() => {});
}

/**
 * « Réponse vocale »: the candidate records an answer of 2 minutes at most
 * (it stops by itself there), listens to it, and records again if they
 * like. Where the browser cannot record or the microphone is refused (an
 * in-app browser, an old phone), an audio file stands in: on a phone the
 * picker offers the system's recorder. Sent like a « Fichier » answer.
 */
export function VoiceQuestionField({
  question: q,
  file,
  onChange,
}: Readonly<{ question: CareersQuestion; file: File | null; onChange: (file: File | null) => void }>) {
  const t = useTranslations("careers.apply.voice");
  const whyNot = useWhyNot();
  const supported = useSyncExternalStore(noSubscribe, canRecord, () => false);
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // What plays the answer back: made when it is recorded or picked, let go when it is replaced.
  const [preview, setPreview] = useState<{ url: string; seconds: number | null } | null>(null);
  const live = useRef<Live | null>(null);
  const previewUrl = useRef<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const release = () => {
    const l = live.current;
    if (!l) return;
    live.current = null;
    letGo(l);
    setAnalyser(null);
  };

  // Leaving the page: the microphone and the playback go with it.
  useEffect(() => {
    const held = live;
    const played = previewUrl;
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

  const show = (next: File | null, length: number | null) => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = next ? URL.createObjectURL(next) : null;
    setPreview(previewUrl.current ? { url: previewUrl.current, seconds: length } : null);
    onChange(next);
  };

  const stop = () => {
    const l = live.current;
    if (l && l.recorder.state !== "inactive") l.recorder.stop();
  };

  const record = async () => {
    setProblem(null);
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setPhase("idle");
      setProblem(err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError") ? "denied" : "failed");
      return;
    }
    try {
      const type = recordingType((x) => MediaRecorder.isTypeSupported(x));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      const started = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const length = Math.min(VOICE_MAX_SECONDS, (Date.now() - started) / 1000);
        release();
        setPhase("idle");
        const mime = recorder.mimeType || type || chunks[0]?.type || "audio/webm";
        const blob = new Blob(chunks, { type: mime });
        if (blob.size === 0) return setProblem("empty");
        if (blob.size > VOICE_MAX_BYTES) return setProblem("tooBig");
        show(new File([blob], `${t("fileName")}.${audioExtension(mime)}`, { type: mime }), length);
      };
      // The level, for the waveform; recording goes on without it.
      let context: AudioContext | null = null;
      try {
        context = new AudioContext();
        const node = context.createAnalyser();
        node.fftSize = 1024;
        node.smoothingTimeConstant = 0.6;
        context.createMediaStreamSource(stream).connect(node);
        setAnalyser(node);
      } catch {
        context = null;
      }
      const timer = window.setInterval(() => {
        const elapsed = (Date.now() - started) / 1000;
        setSeconds(elapsed);
        if (elapsed >= VOICE_MAX_SECONDS) stop();
      }, 250);
      live.current = { recorder, stream, context, timer };
      setSeconds(0);
      recorder.start(1000);
      setPhase("recording");
    } catch {
      for (const track of stream.getTracks()) track.stop();
      release();
      setPhase("idle");
      setProblem("failed");
    }
  };

  /** A recording made elsewhere: checked for size and, when the browser can tell, length. */
  const pick = (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > VOICE_MAX_BYTES) return setProblem("tooBig");
    setProblem(null);
    const url = URL.createObjectURL(picked);
    const probe = new Audio();
    const done = (length: number | null) => {
      URL.revokeObjectURL(url);
      if (length !== null && length > VOICE_MAX_SECONDS + 1) return setProblem("tooLong");
      show(picked, length);
    };
    probe.preload = "metadata";
    probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) ? probe.duration : null);
    // Not readable here (an iPhone's .m4a on an old browser…): the server checks it.
    probe.onerror = () => done(null);
    probe.src = url;
  };

  const restart = () => {
    show(null, null);
    void record();
  };

  // Recording is out of reach: a file picker, and why.
  const fallback = !supported || problem === "denied";

  return (
    <div className="space-y-1.5">
      <p className="font-medium text-sm">
        {q.label}
        {q.required && <span className="text-destructive"> *</span>}
      </p>
      <input
        ref={picker}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          pick(picked);
        }}
      />

      {file && preview ? (
        <div className="space-y-2.5 rounded-xl bg-page p-3">
          <audio controls src={preview.url} preload="metadata" className="h-10 w-full" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs">
              {preview.seconds !== null ? t("ready", { time: clock(preview.seconds) }) : t("readyFile")}
            </span>
            <span className="flex items-center gap-1">
              {supported && problem !== "denied" && (
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-medium text-sm hover:bg-card"
                >
                  <IconRefresh className="size-4" />
                  {t("restart")}
                </button>
              )}
              <button type="button" aria-label={t("remove")} title={t("remove")} onClick={() => show(null, null)} className="rounded-lg p-2 hover:bg-card">
                <IconX className="size-4" />
              </button>
            </span>
          </div>
        </div>
      ) : phase === "recording" ? (
        <div className="flex items-center gap-3 rounded-xl bg-page px-3 py-2.5">
          <span aria-hidden className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
          </span>
          <span className="shrink-0 font-medium text-sm tabular-nums" aria-live="off">
            {t("elapsed", { time: clock(seconds), max: clock(VOICE_MAX_SECONDS) })}
          </span>
          <LiveWaveform analyser={analyser} />
          <button
            type="button"
            onClick={stop}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-sm text-white"
          >
            <IconPlayerStopFilled className="size-4" />
            {t("stop")}
          </button>
        </div>
      ) : fallback ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className="flex w-full items-center gap-3 rounded-xl bg-page px-4 py-3.5 text-left transition-colors hover:bg-page/70"
          >
            <IconUpload className="size-5 shrink-0" />
            <span className="min-w-0">
              <span className="block font-medium text-sm">{t("pick")}</span>
              <span className="block text-foreground/60 text-xs">{t("pickHint")}</span>
            </span>
          </button>
          <p className="text-muted-foreground text-xs">{problem === "denied" ? t("problem.denied") : t("unsupported")}</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => void record()}
            disabled={phase === "starting"}
            title={whyNot([phase === "starting", "wait"])}
            className="flex w-full items-center gap-3 rounded-xl bg-page px-4 py-3.5 text-left transition-colors hover:bg-page/70 disabled:opacity-60"
          >
            {phase === "starting" ? <Loader className="size-5 shrink-0 animate-spin" /> : <IconMicrophone className="size-5 shrink-0" />}
            <span className="min-w-0">
              <span className="block font-medium text-sm">{t("record")}</span>
              <span className="block text-foreground/60 text-xs">{t("recordHint")}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className="font-medium text-muted-foreground text-xs underline underline-offset-2 hover:text-foreground"
          >
            {t("orPick")}
          </button>
        </div>
      )}
      {problem && problem !== "denied" && <p className="text-destructive text-sm">{t(`problem.${problem}`)}</p>}
    </div>
  );
}
