"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  IconCheck,
  IconMicrophoneOff,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconRotate,
  IconX,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { ActionDialog } from "#/components/action-dialog";
import { useVoiceRecorder, type VoiceTake } from "#/features/careers/use-voice-recorder";
import { clock } from "#/features/careers/voice-answer";
import { httpStatusOf } from "#/lib/api/friendly-error";
import {
  answerPractice,
  fetchPracticeReactionAudio,
  practiceSessionKey,
  practiceStateKey,
  type PracticeAnswered,
  type PracticeSession,
} from "#/lib/api/interview-practice-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";
import { levelReader, type Conversation } from "./conversation-audio";
import { feedTurn, orbLevel, resumeTurn, startTurn, TURN, type TurnState } from "./turn-taking";
import { usePracticeError } from "./use-practice-error";
import { useQuestionVoice, useSpokenAudio } from "./use-question-voice";
import { VoiceOrb, type OrbMode } from "./voice-orb";

/** Where one question's turn is. */
type Phase = "starting" | "speaking" | "blocked" | "listening" | "sending" | "reacting" | "nothing" | "sendFailed" | "paused";

const ORB: Record<Phase, OrbMode> = {
  starting: "idle",
  speaking: "speaking",
  blocked: "idle",
  listening: "listening",
  sending: "thinking",
  reacting: "speaking",
  nothing: "idle",
  sendFailed: "idle",
  paused: "idle",
};

/** The browser's voice gives no level: a gentle pulse while it speaks. */
const pulse = () => 0.3 + 0.2 * Math.sin(performance.now() / 170);

/** The voice controls: round, as in the worker app, each with its word under it (a phone shows no tooltip). */
const ROUND = "flex size-14 shrink-0 items-center justify-center rounded-full bg-page text-foreground transition-transform hover:bg-page/70 active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100";
const ROUND_PRIMARY = "flex size-16 shrink-0 items-center justify-center rounded-full bg-whatsapp text-white transition-transform hover:bg-whatsapp/90 active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100";

/**
 * One question, hands free: it is said aloud on its own (the orb follows the
 * voice), then the microphone listens (the orb follows the candidate) until
 * they have finished — heard from the silence (turn-taking.ts), « J'ai
 * terminé », or the 2 minutes — and the answer goes off by itself. The
 * recruiter then reacts aloud (« Merci, c'est très clair. »), and only then
 * does the session move on: the next question mounts in its place.
 */
export function ConversationTurn({
  token,
  session,
  index,
  maxSeconds,
  conversation: conv,
  onClose,
}: Readonly<{
  token: string;
  session: PracticeSession;
  index: number;
  maxSeconds: number;
  conversation: Conversation;
  /** × : the session stays where it is, to resume later. */
  onClose: () => void;
}>) {
  const t = useTranslations("interviewPractice");
  const whyNot = useWhyNot();
  const practiceError = usePracticeError();
  const queryClient = useQueryClient();
  const question = session.questions[index];
  const total = session.questions.length;
  const max = clock(maxSeconds);

  const [phase, setPhase] = useState<Phase>("starting");
  const phaseRef = useRef<Phase>("starting");
  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);
  // What the orb follows now: the voice, the microphone, or nothing.
  const level = useRef<(() => number) | null>(null);
  const turn = useRef<TurnState | null>(null);
  const detector = useRef<number | null>(null);
  /**
   * What « Pause » held: the question where it stopped, or the answer being
   * recorded (since `pausedAt`); « lost »: the answer could not be held (a
   * browser that cannot pause a recording), « Reprendre » starts it again.
   */
  const pausedFrom = useRef<"speaking" | "listening" | "lost">("speaking");
  // The same, for the screen (a ref is not read while rendering).
  const [holdingAnswer, setHoldingAnswer] = useState(false);
  const pausedAt = useRef(0);
  // « Recommencer » over an answer worth keeping: asked first.
  const [dropping, setDropping] = useState(false);
  // The recording sent: kept to send again when sending failed.
  const kept = useRef<VoiceTake | null>(null);
  const mic = useMemo(() => levelReader(conv.micLevel), [conv.micLevel]);
  const spoken = useMemo(() => levelReader(conv.voice), [conv.voice]);
  // Ours ends just before the recorder's own 2-minute stop, so that one never sends an empty answer.
  const turnConfig = useMemo(() => ({ ...TURN, maxMs: maxSeconds * 1000 - 300 }), [maxSeconds]);

  // The answer taken, held while the reaction to it is said: keeping it moves the session on.
  const [reaction, setReaction] = useState<string | null>(null);
  const answered = useRef<PracticeSession | null>(null);
  const moveOn = useCallback(() => {
    const next = answered.current;
    answered.current = null;
    if (next) queryClient.setQueryData(practiceSessionKey(token, session.id), next);
  }, [queryClient, session.id, token]);

  const send = useMutation({
    mutationFn: (take: VoiceTake) => answerPractice(token, session.id, index, take.file, take.seconds ?? 0),
    onSuccess: ({ reaction: said, ...next }: PracticeAnswered) => {
      void queryClient.invalidateQueries({ queryKey: practiceStateKey(token), exact: true });
      answered.current = next;
      if (!said) return moveOn();
      go("reacting");
      setReaction(said);
    },
    onError: () => go("sendFailed"),
  });

  const rec = useVoiceRecorder({
    fileName: `${t("voice.fileName")}-${index + 1}`,
    maxSeconds,
    onTake: (take) => {
      if (!take) return;
      kept.current = take;
      level.current = null;
      go("sending");
      send.mutate(take);
    },
  });

  const stopListening = useCallback(() => {
    if (detector.current !== null) window.clearInterval(detector.current);
    detector.current = null;
  }, []);

  // Defined below; the voice's « ended » calls the latest.
  const listenRef = useRef<() => void>(() => {});
  const voice = useQuestionVoice({
    token,
    sessionId: session.id,
    index,
    text: question?.text ?? "",
    language: session.language,
    element: conv.element,
    onEnded: () => {
      if (phaseRef.current === "speaking") listenRef.current();
    },
  });

  const reactionKey = useMemo(() => ["interview-practice-reaction", token, session.id, index] as const, [token, session.id, index]);
  const reactionAudio = useCallback(() => fetchPracticeReactionAudio(token, session.id, index), [token, session.id, index]);
  const reactionVoice = useSpokenAudio({
    queryKey: reactionKey,
    queryFn: reactionAudio,
    enabled: reaction !== null,
    text: reaction ?? "",
    language: session.language,
    element: conv.element,
    onEnded: moveOn,
  });
  // Said once its recording is here (or known to be missing); refused, the session simply moves on.
  const reactionVoiceRef = useRef(reactionVoice);
  useEffect(() => {
    reactionVoiceRef.current = reactionVoice;
  });
  useEffect(() => {
    if (reaction === null) return;
    let live = true;
    void reactionVoiceRef.current.ready().then(async () => {
      if (!live) return;
      level.current = conv.voice ? () => orbLevel(spoken()) : pulse;
      const how = await reactionVoiceRef.current.play();
      if (how === "speech") level.current = pulse;
      else if (how === "blocked") moveOn();
    });
    return () => {
      live = false;
    };
  }, [conv.voice, moveOn, reaction, spoken]);

  /** Hears when the answer is over. Without a level to read, only « J'ai terminé » (or the 2 minutes) ends it. */
  const watch = useCallback(() => {
    stopListening();
    if (!conv.micLevel) return;
    detector.current = window.setInterval(() => {
      const state = turn.current;
      if (!state) return;
      const r = feedTurn(state, mic(), performance.now(), turnConfig);
      turn.current = r.state;
      if (!r.end) return;
      stopListening();
      level.current = null;
      if (r.end === "nothing") {
        rec.cancel();
        go("nothing");
      } else rec.stop();
    }, 50);
  }, [conv.micLevel, go, mic, rec, stopListening, turnConfig]);

  const listen = useCallback(() => {
    voice.stop();
    stopListening();
    rec.cancel();
    kept.current = null;
    send.reset();
    if (!conv.mic) return;
    void conv.context?.resume().catch(() => {});
    level.current = () => orbLevel(mic());
    go("listening");
    void rec.record(conv.mic);
    turn.current = startTurn(performance.now());
    watch();
  }, [conv, go, mic, rec, send, stopListening, voice, watch]);
  useEffect(() => {
    listenRef.current = listen;
  });

  const speak = useCallback(async () => {
    stopListening();
    rec.cancel();
    send.reset();
    go("speaking");
    void conv.context?.resume().catch(() => {});
    level.current = conv.voice ? () => orbLevel(spoken()) : pulse;
    const how = await voice.play();
    if (how === "blocked") {
      level.current = null;
      go("blocked");
    } else if (how === "speech") level.current = pulse;
  }, [conv, go, rec, send, spoken, stopListening, voice]);

  // The question is said as soon as its recording is here (or known to be
  // missing: then the browser's voice; with no voice at all, it is read).
  const speakRef = useRef(speak);
  useEffect(() => {
    speakRef.current = speak;
  });
  const { ready } = voice;
  useEffect(() => {
    let live = true;
    void ready().then(() => {
      if (live) void speakRef.current();
    });
    return () => {
      live = false;
    };
  }, [ready]);

  // Leaving (the next question, ×): nothing keeps listening.
  useEffect(() => stopListening, [stopListening]);

  /** « Pause »: the question stops where it is; the answer is held, its clock and its silence watch too. */
  const pause = () => {
    if (phaseRef.current === "speaking") {
      pausedFrom.current = "speaking";
      voice.pause();
    } else {
      stopListening();
      if (rec.pause()) {
        pausedFrom.current = "listening";
        pausedAt.current = performance.now();
      } else {
        pausedFrom.current = "lost";
        rec.cancel();
      }
    }
    level.current = null;
    setHoldingAnswer(pausedFrom.current === "listening");
    go("paused");
  };

  /** « Reprendre »: on from where « Pause » held it; when it cannot, that step starts again. */
  const resume = () => {
    setHoldingAnswer(false);
    if (pausedFrom.current === "speaking") {
      if (!voice.paused) return void speak();
      void conv.context?.resume().catch(() => {});
      level.current = voice.synthetic || !conv.voice ? pulse : () => orbLevel(spoken());
      go("speaking");
      voice.resume();
      return;
    }
    if (pausedFrom.current === "listening" && rec.resume()) {
      if (turn.current) turn.current = resumeTurn(turn.current, performance.now() - pausedAt.current);
      void conv.context?.resume().catch(() => {});
      level.current = () => orbLevel(mic());
      go("listening");
      watch();
      return;
    }
    listen();
  };

  /** « J'ai terminé »: sent, unless nothing was heard; a held answer too. */
  const done = () => {
    const heard = !conv.micLevel || (turn.current?.voicedMs ?? 0) >= TURN.heardMs;
    stopListening();
    level.current = null;
    if (heard) rec.stop();
    else {
      rec.cancel();
      go("nothing");
    }
  };

  const close = () => {
    stopListening();
    rec.cancel();
    voice.stop();
    reactionVoice.stop();
    moveOn();
    onClose();
  };

  if (!question) return null;
  const sending = phase === "sending" || phase === "reacting";
  // An answer under way: being recorded, or held by « Pause ».
  const holding = phase === "paused" && holdingAnswer;
  const answering = phase === "listening" || holding;
  // Worth not losing by a wrong tap: a few seconds said, or one that could not be sent.
  const worthKeeping = (answering && rec.seconds >= ANSWER_WORTH_KEEPING_S) || phase === "sendFailed";
  // One way to start over: the question said again, then a new answer.
  const startOver = () => (worthKeeping ? setDropping(true) : void speak());
  const sendError =
    phase === "sendFailed"
      ? httpStatusOf(send.error) === 503
        ? t("errors.transcribe")
        : practiceError(send.error, t("errors.send"))
      : null;

  const status =
    phase === "listening"
      ? `${t("talk.listening")} ${t("talk.time", { time: clock(rec.seconds), max })}`
      : phase === "sending"
        ? t("talk.thinking")
        : phase === "paused"
          ? t("talk.paused")
          : null;

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex w-full gap-1.5" aria-hidden>
        {session.questions.map((q) => (
          <span key={q.index} className={cn("h-1.5 flex-1 rounded-full", q.index <= index ? "bg-ink" : "bg-page")} />
        ))}
      </div>

      <VoiceOrb
        mode={ORB[phase]}
        level={level}
        className="py-4"
        onTap={phase === "blocked" ? () => void speak() : undefined}
        tapLabel={phase === "blocked" ? t("talk.tapToListen") : undefined}
      />

      <div className="min-h-6" aria-live="polite">
        {status && (
          <p className="inline-flex items-center gap-2 font-semibold tabular-nums">
            {sending && <Loader className="size-4 animate-spin" />}
            {status}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="font-semibold text-muted-foreground text-sm">{t("question.counter", { n: index + 1, total })}</p>
        {phase === "reacting" && reaction ? (
          <p className="text-base text-muted-foreground italic leading-snug sm:text-lg">{reaction}</p>
        ) : (
          <p className="text-base leading-snug sm:text-lg">{question.text}</p>
        )}
      </div>

      {phase === "nothing" && (
        <div className="w-full space-y-3 rounded-2xl bg-page p-4">
          <p className="flex items-center justify-center gap-2 font-semibold">
            <IconMicrophoneOff className="size-5" />
            {t("talk.nothing")}
          </p>
          <p className="text-muted-foreground text-sm">{t("talk.nothingHint")}</p>
          <button type="button" onClick={listen} className="h-12 w-full rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90">
            {t("talk.answerAgain")}
          </button>
        </div>
      )}

      {sendError && (
        <div className="w-full space-y-3">
          <p role="alert" className="rounded-2xl bg-destructive/8 px-4 py-3 text-destructive text-sm">
            {sendError}
          </p>
          <button
            type="button"
            onClick={() => {
              if (!kept.current) return listen();
              go("sending");
              send.mutate(kept.current);
            }}
            className="h-12 w-full rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90"
          >
            {t("talk.retrySend")}
          </button>
        </div>
      )}

      <div className="flex w-full items-start justify-center gap-2 pt-2 sm:gap-3">
        {phase === "paused" ? (
          <RoundButton title={t("talk.resume")} caption={t("talk.short.resume")} onClick={resume}>
            <IconPlayerPlayFilled className="size-6" />
          </RoundButton>
        ) : (
          <RoundButton
            title={whyNot([phase !== "speaking" && phase !== "listening", "wait"]) ?? t("talk.pause")}
            caption={t("talk.short.pause")}
            onClick={pause}
            disabled={phase !== "speaking" && phase !== "listening"}
          >
            <IconPlayerPauseFilled className="size-6" />
          </RoundButton>
        )}
        <RoundButton
          title={whyNot([sending || phase === "starting", "wait"]) ?? t("talk.restart")}
          caption={t("talk.short.restart")}
          onClick={startOver}
          disabled={sending || phase === "starting"}
        >
          <IconRotate className="size-6" />
        </RoundButton>
        <RoundButton
          title={whyNot([!answering, "wait"]) ?? t("talk.done")}
          caption={t("talk.short.done")}
          onClick={done}
          disabled={!answering}
          primary
        >
          <IconCheck className="size-7" stroke={3} />
        </RoundButton>
        <RoundButton title={t("talk.close")} caption={t("talk.short.close")} onClick={close}>
          <IconX className="size-6" />
        </RoundButton>
      </div>

      <ActionDialog
        open={dropping}
        onOpenChange={setDropping}
        title={t("talk.drop.title")}
        description={phase === "sendFailed" ? t("talk.drop.unsent") : t("talk.drop.text")}
        confirmLabel={t("talk.drop.confirm")}
        tone="warning"
        onConfirm={() => {
          setDropping(false);
          void speak();
        }}
      />
    </div>
  );
}

/** Seconds of an answer after which a wrong tap would cost something. */
const ANSWER_WORTH_KEEPING_S = 3;

/** A round control, its word under it: what a phone shows, with no hover. */
function RoundButton({
  title,
  caption,
  onClick,
  disabled = false,
  primary = false,
  children,
}: Readonly<{ title: string; caption: string; onClick: () => void; disabled?: boolean; primary?: boolean; children: React.ReactNode }>) {
  return (
    <div className={cn("flex flex-col items-center gap-1.5", primary ? "min-w-16" : "min-w-14")}>
      {/* As tall as the big one: the words line up. */}
      <div className="flex h-16 items-center">
        <button type="button" onClick={onClick} disabled={disabled} aria-label={title} title={title} className={primary ? ROUND_PRIMARY : ROUND}>
          {children}
        </button>
      </div>
      <span aria-hidden className={cn("whitespace-nowrap font-medium text-[11px] text-muted-foreground leading-tight", disabled && "opacity-40")}>
        {caption}
      </span>
    </div>
  );
}

/**
 * Before the conversation can speak: the one tap browsers need (a session
 * opened by its link, after a reload), or the microphone being opened.
 */
export function ConversationBegin({
  index,
  total,
  opening,
  onBegin,
}: Readonly<{ index: number; total: number; opening: boolean; onBegin: () => void }>) {
  const t = useTranslations("interviewPractice");
  const idle = useRef<(() => number) | null>(null);
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <VoiceOrb mode="idle" level={idle} className="py-4" />
      <div className="space-y-1.5">
        <h1 className="font-semibold text-xl">{t("talk.beginTitle")}</h1>
        <p className="text-muted-foreground text-sm">{t("question.counter", { n: index + 1, total })}</p>
        <p className="text-muted-foreground text-sm">{t("talk.beginHint")}</p>
      </div>
      <button
        type="button"
        onClick={onBegin}
        disabled={opening}
        title={opening ? t("talk.opening") : undefined}
        className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-base text-white hover:bg-ink/90 disabled:opacity-60"
      >
        {opening ? <Loader className="size-5 animate-spin" /> : <IconPlayerPlayFilled className="size-5" />}
        {opening ? t("talk.opening") : t("talk.resume")}
      </button>
    </div>
  );
}
