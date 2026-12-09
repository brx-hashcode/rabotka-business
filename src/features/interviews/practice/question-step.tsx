"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  IconMicrophone,
  IconPlayerStopFilled,
  IconRefresh,
  IconSend,
  IconUpload,
  IconVolume,
  IconX,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { LiveWaveform } from "#/components/live-waveform";
import { useVoiceRecorder } from "#/features/careers/use-voice-recorder";
import { clock } from "#/features/careers/voice-answer";
import { httpStatusOf } from "#/lib/api/friendly-error";
import {
  answerPractice,
  practiceSessionKey,
  practiceStateKey,
  type PracticeSession,
} from "#/lib/api/interview-practice-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";
import { usePracticeError } from "./use-practice-error";
import { useQuestionVoice } from "./use-question-voice";

/**
 * One question of a session: said aloud on a tap (and again as often as
 * wanted), written, then the answer recorded — listened to, recorded again
 * if need be — and sent. Sending transcribes it (a few seconds); a failed
 * transcription keeps the recording to send again.
 */
export function QuestionStep({
  token,
  session,
  index,
  maxSeconds,
  micRefused = false,
}: Readonly<{
  token: string;
  session: PracticeSession;
  index: number;
  maxSeconds: number;
  /** The conversation could not open the microphone: a recording is joined instead. */
  micRefused?: boolean;
}>) {
  const t = useTranslations("interviewPractice");
  const whyNot = useWhyNot();
  const practiceError = usePracticeError();
  const queryClient = useQueryClient();
  const question = session.questions[index];
  const total = session.questions.length;
  const last = index === total - 1;
  const voice = useQuestionVoice({ token, sessionId: session.id, index, text: question?.text ?? "", language: session.language });
  const rec = useVoiceRecorder({ fileName: `${t("voice.fileName")}-${index + 1}`, maxSeconds });
  const picker = useRef<HTMLInputElement>(null);
  const max = clock(maxSeconds);
  const fallback = rec.fallback || micRefused;

  const send = useMutation({
    mutationFn: () => {
      if (!rec.take) throw new Error("no recording");
      return answerPractice(token, session.id, index, rec.take.file, rec.take.seconds ?? 0);
    },
    onSuccess: (next) => {
      queryClient.setQueryData(practiceSessionKey(token, session.id), next);
      void queryClient.invalidateQueries({ queryKey: practiceStateKey(token), exact: true });
    },
  });
  const sendError = send.isError
    ? httpStatusOf(send.error) === 503
      ? t("errors.transcribe")
      : practiceError(send.error, t("errors.send"))
    : null;

  if (!question) return null;

  const startRecording = () => {
    voice.stop();
    send.reset();
    void rec.record();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold text-sm">{t("question.counter", { n: index + 1, total })}</p>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {session.questions.map((q) => (
            <span key={q.index} className={cn("h-1.5 flex-1 rounded-full", q.index <= index ? "bg-ink" : "bg-page")} />
          ))}
        </div>
      </div>

      <p className="font-semibold text-xl leading-snug sm:text-2xl">{question.text}</p>

      {voice.available && (
        <button
          type="button"
          onClick={() => (voice.playing ? voice.stop() : void voice.play())}
          disabled={voice.loading || rec.phase === "recording"}
          title={whyNot([voice.loading, "loading"], [rec.phase === "recording", "wait"])}
          aria-live="polite"
          className="inline-flex h-12 items-center gap-2 rounded-full bg-page px-5 font-medium transition-colors hover:bg-page/70 disabled:opacity-60"
        >
          {voice.loading ? (
            <Loader className="size-5 animate-spin" />
          ) : voice.playing ? (
            <IconPlayerStopFilled className="size-5" />
          ) : (
            <IconVolume className="size-5" />
          )}
          {voice.loading
            ? t("question.loadingAudio")
            : voice.playing
              ? t("question.stopListening")
              : voice.played
                ? t("question.listenAgain")
                : t("question.listen")}
        </button>
      )}
      {voice.failed && <p className="text-muted-foreground text-sm">{t("errors.audio")}</p>}

      <input
        ref={picker}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          send.reset();
          rec.pick(picked);
        }}
      />

      {send.isPending ? (
        <div role="status" className="flex items-center gap-3 rounded-2xl bg-page p-5">
          <Loader className="size-6 shrink-0 animate-spin" />
          <p className="font-medium">{t("voice.transcribing")}</p>
        </div>
      ) : rec.take ? (
        <div className="space-y-3">
          <div className="space-y-2.5 rounded-2xl bg-page p-4">
            <audio controls src={rec.take.url} preload="metadata" className="h-10 w-full" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">
                {rec.take.seconds !== null ? t("voice.ready", { time: clock(rec.take.seconds) }) : t("voice.readyFile")}
              </span>
              <span className="flex items-center gap-1">
                {!fallback && (
                  <button
                    type="button"
                    onClick={() => {
                      voice.stop();
                      send.reset();
                      rec.restart();
                    }}
                    className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 font-medium text-sm hover:bg-card"
                  >
                    <IconRefresh className="size-4" />
                    {t("voice.restart")}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t("voice.remove")}
                  title={t("voice.remove")}
                  onClick={() => {
                    send.reset();
                    rec.clear();
                  }}
                  className="flex size-11 items-center justify-center rounded-full hover:bg-card"
                >
                  <IconX className="size-4" />
                </button>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => send.mutate()}
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-base text-white hover:bg-ink/90"
          >
            <IconSend className="size-5" />
            {last ? t("voice.sendLast") : t("voice.send")}
          </button>
        </div>
      ) : rec.phase === "recording" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl bg-page px-4 py-3">
            <span aria-hidden className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
            </span>
            <span className="shrink-0 font-medium text-sm tabular-nums" aria-live="off">
              {t("voice.elapsed", { time: clock(rec.seconds), max })}
            </span>
            <LiveWaveform analyser={rec.analyser} />
          </div>
          <button
            type="button"
            onClick={rec.stop}
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-base text-white hover:bg-ink/90"
          >
            <IconPlayerStopFilled className="size-5" />
            {t("voice.stop")}
          </button>
        </div>
      ) : fallback ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-ink px-5 py-3.5 text-left text-white transition-colors hover:bg-ink/90"
          >
            <IconUpload className="size-6 shrink-0" />
            <span className="min-w-0">
              <span className="block font-semibold">{t("voice.pick")}</span>
              <span className="block text-sm text-white/70">{t("voice.pickHint", { max })}</span>
            </span>
          </button>
          <p className="text-muted-foreground text-sm">{rec.problem === "denied" || micRefused ? t("voice.problem.denied") : t("voice.unsupported")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={startRecording}
            disabled={rec.phase === "starting"}
            title={whyNot([rec.phase === "starting", "wait"])}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-ink px-5 py-3.5 text-left text-white transition-colors hover:bg-ink/90 disabled:opacity-60"
          >
            {rec.phase === "starting" ? <Loader className="size-6 shrink-0 animate-spin" /> : <IconMicrophone className="size-6 shrink-0" />}
            <span className="min-w-0">
              <span className="block font-semibold">{t("voice.record")}</span>
              <span className="block text-sm text-white/70">{t("voice.recordHint", { max })}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className="inline-flex h-11 items-center px-1 font-medium text-muted-foreground text-sm underline underline-offset-2 hover:text-foreground"
          >
            {t("voice.orPick")}
          </button>
        </div>
      )}

      {rec.problem && rec.problem !== "denied" && (
        <p className="text-destructive text-sm">{t(`voice.problem.${rec.problem}`, { max })}</p>
      )}
      {sendError && (
        <p role="alert" className="rounded-2xl bg-destructive/8 px-4 py-3 text-destructive text-sm">
          {sendError}
        </p>
      )}
    </div>
  );
}
