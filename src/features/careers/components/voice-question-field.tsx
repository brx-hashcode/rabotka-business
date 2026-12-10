"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { IconMicrophone, IconPlayerStopFilled, IconRefresh, IconUpload, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { LiveWaveform } from "#/components/live-waveform";
import { useWhyNot } from "#/lib/use-why-not";
import type { CareersQuestion } from "#/lib/api/careers-controller";
import { useVoiceRecorder } from "../use-voice-recorder";
import { clock, VOICE_MAX_SECONDS } from "../voice-answer";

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
  const { supported, phase, seconds, analyser, problem, take: preview, fallback, record, stop, pick, clear, restart } = useVoiceRecorder({
    fileName: t("fileName"),
    onTake: (take) => onChange(take?.file ?? null),
  });
  const picker = useRef<HTMLInputElement>(null);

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
              <button type="button" aria-label={t("remove")} title={t("remove")} onClick={clear} className="rounded-lg p-2 hover:bg-card">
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
