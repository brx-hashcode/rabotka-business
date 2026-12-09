"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconHandStop, IconLock, IconMicrophone, IconReportAnalytics, IconVolume } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { Bone } from "#/components/page-skeletons";
import { clock } from "#/features/careers/voice-answer";
import { httpStatusOf } from "#/lib/api/friendly-error";
import { getInvitation } from "#/lib/api/interview-controller";
import {
  getPracticeSession,
  getPracticeState,
  practiceSessionKey,
  practiceStateKey,
  startPractice,
  type PracticeState,
} from "#/lib/api/interview-practice-controller";
import { closeConversation, closeMicrophone, openConversation, type Conversation } from "./conversation-audio";
import { ConversationBegin, ConversationTurn } from "./conversation";
import { DebriefView } from "./debrief-view";
import { PracticeActions } from "./practice-actions";
import { PracticeHeader } from "./practice-header";
import { debriefPending, practiceStep } from "./practice-state";
import { QuestionStep } from "./question-step";
import { usePracticeError } from "./use-practice-error";

/** The debrief is asked for this often while it is written… */
const DEBRIEF_POLL_MS = 3000;
/** …and no longer than this: then the page says to come back. */
const DEBRIEF_WAIT_MS = 3 * 60 * 1000;

/**
 * « S'entraîner à l'entretien »: before a session, what it is and the way to
 * start (or pay, or wait); then one question at a time; then the debrief.
 * The session open is in the address (`?session=`), so a reload, or the
 * card's « Reprendre », lands where it stopped.
 */
export function PracticePage({ token, initialSession }: Readonly<{ token: string; initialSession: string | null }>) {
  const t = useTranslations("interviewPractice");
  const ti = useTranslations("interviewInvite");
  const practiceError = usePracticeError();
  const queryClient = useQueryClient();
  const invitation = useQuery({ queryKey: ["invitation", token], queryFn: () => getInvitation(token), retry: false });
  const state = useQuery({ queryKey: practiceStateKey(token), queryFn: () => getPracticeState(token), retry: false });
  const [sessionId, setSessionId] = useState<string | null>(initialSession);
  const backHref = `/interview/${encodeURIComponent(token)}`;

  // The hands-free conversation's sound and microphone, opened in a tap and
  // kept from one question to the next; released on leaving or at the end.
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [opening, setOpening] = useState(false);
  const held = useRef<Conversation | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      closeConversation(held.current);
      held.current = null;
    };
  }, []);
  /** From a tap only: the browser allows sound and the microphone from one. */
  const begin = () => {
    if (held.current || opening) return;
    setOpening(true);
    void openConversation().then((c) => {
      if (!alive.current) return closeConversation(c);
      held.current = c;
      setConversation(c);
      setOpening(false);
    });
  };
  const release = () => {
    closeConversation(held.current);
    held.current = null;
    setConversation(null);
  };

  const open = (id: string | null) => {
    setSessionId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("session", id);
    else url.searchParams.delete("session");
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  };

  const start = useMutation({
    mutationFn: () => startPractice(token),
    onSuccess: (session) => {
      queryClient.setQueryData(practiceSessionKey(token, session.id), session);
      void queryClient.invalidateQueries({ queryKey: practiceStateKey(token), exact: true });
      open(session.id);
    },
    // Refused (closed, the daily cap, to pay): the state says what now.
    onError: () => void queryClient.invalidateQueries({ queryKey: practiceStateKey(token), exact: true }),
  });
  const startError = start.isError
    ? httpStatusOf(start.error) === 503
      ? t("errors.questions")
      : practiceError(start.error, t("errors.start"))
    : null;

  const i = invitation.data;
  const s = state.data;

  return (
    <main className="min-h-svh bg-page px-4 py-6 sm:py-12">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <PracticeHeader href={backHref} label={t("back")} />

        <section className="rounded-3xl bg-card p-4 sm:p-8">
          {invitation.isLoading || state.isLoading ? (
            <div className="space-y-4">
              <Bone className="h-6 w-2/3" />
              <Bone className="h-24 w-full rounded-2xl" />
              <Bone className="h-14 w-full rounded-full" />
            </div>
          ) : !i || !s ? (
            <div className="space-y-2 text-center">
              <h1 className="font-semibold text-lg">{ti("notFoundTitle")}</h1>
              <p className="text-muted-foreground text-sm">{practiceError(invitation.error ?? state.error, ti("notFoundText"))}</p>
            </div>
          ) : sessionId ? (
            <Session
              key={sessionId}
              token={token}
              id={sessionId}
              maxSeconds={s.maxSeconds}
              backHref={backHref}
              conversation={conversation}
              opening={opening}
              onBegin={begin}
              onFinished={() => closeMicrophone(held.current)}
              onRestart={() => {
                release();
                void queryClient.invalidateQueries({ queryKey: practiceStateKey(token), exact: true });
                start.reset();
                open(null);
              }}
            />
          ) : start.isPending ? (
            <div role="status" className="space-y-4 py-10 text-center">
              <Loader className="mx-auto size-10 animate-spin" />
              <div className="space-y-1">
                <p className="font-semibold text-lg">{t("intro.preparing")}</p>
                <p className="text-muted-foreground text-sm">{t("intro.preparingHint")}</p>
              </div>
            </div>
          ) : (
            <Intro
              state={s}
              jobTitle={i.jobTitle}
              businessName={i.businessName}
              actions={
                <PracticeActions
                  token={token}
                  state={s}
                  onStart={() => {
                    begin();
                    start.mutate();
                  }}
                  onResume={(id) => {
                    begin();
                    open(id);
                  }}
                  starting={start.isPending}
                />
              }
              error={startError}
            />
          )}
        </section>
      </div>
    </main>
  );
}

function Intro({
  state,
  jobTitle,
  businessName,
  actions,
  error,
}: Readonly<{ state: PracticeState; jobTitle: string; businessName: string; actions: React.ReactNode; error: string | null }>) {
  const t = useTranslations("interviewPractice");
  const steps = [
    { icon: IconVolume, text: t("intro.step1", { count: state.questions }) },
    { icon: IconMicrophone, text: t("intro.step2", { max: clock(state.maxSeconds) }) },
    { icon: IconReportAnalytics, text: t("intro.step3") },
  ];
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-muted-foreground text-sm">
          {jobTitle} · {businessName}
        </p>
        <h1 className="font-semibold text-2xl tracking-tight">{t("title")}</h1>
      </div>
      <ol className="space-y-3">
        {steps.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-page">
              <Icon className="size-5" />
            </span>
            <span className="pt-2 text-sm leading-relaxed">{text}</span>
          </li>
        ))}
      </ol>
      <div className="space-y-2 rounded-2xl bg-page p-4 text-sm">
        <p className="flex gap-2.5">
          <IconMicrophone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {t("intro.quiet")}
        </p>
        <p className="flex gap-2.5">
          <IconHandStop className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {t("intro.handsFree")}
        </p>
        <p className="flex gap-2.5">
          <IconLock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {t("intro.private")}
        </p>
      </div>
      {actions}
      {error && (
        <p role="alert" className="rounded-2xl bg-destructive/8 px-4 py-3 text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

/** One session: its next question, or its debrief (asked again while it is written). */
function Session({
  token,
  id,
  maxSeconds,
  backHref,
  conversation,
  opening,
  onBegin,
  onFinished,
  onRestart,
}: Readonly<{
  token: string;
  id: string;
  maxSeconds: number;
  backHref: string;
  conversation: Conversation | null;
  opening: boolean;
  onBegin: () => void;
  /** All answered: the microphone can go (the sound stays, to say the debrief). */
  onFinished: () => void;
  onRestart: () => void;
}>) {
  const t = useTranslations("interviewPractice");
  const practiceError = usePracticeError();
  // Since when the debrief is awaited: past DEBRIEF_WAIT_MS, asking stops.
  const waitingSince = useRef<number | null>(null);
  const [slow, setSlow] = useState(false);
  const session = useQuery({
    queryKey: practiceSessionKey(token, id),
    queryFn: () => getPracticeSession(token, id),
    retry: (count, err) => httpStatusOf(err) !== 404 && count < 2,
    refetchInterval: (q) => {
      if (!debriefPending(q.state.data)) return false;
      waitingSince.current ??= Date.now();
      return Date.now() - waitingSince.current < DEBRIEF_WAIT_MS ? DEBRIEF_POLL_MS : false;
    },
  });
  const data = session.data;
  const pending = debriefPending(data);
  const finished = !!data && practiceStep(data).kind === "debrief";
  const finishedRef = useRef(onFinished);
  useEffect(() => {
    finishedRef.current = onFinished;
  });
  useEffect(() => {
    if (finished) finishedRef.current();
  }, [finished]);

  // Polling stopped with the debrief still being written: say so.
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => {
      if (waitingSince.current !== null && Date.now() - waitingSince.current >= DEBRIEF_WAIT_MS) setSlow(true);
    }, DEBRIEF_POLL_MS);
    return () => clearInterval(timer);
  }, [pending]);

  if (session.isLoading) {
    return (
      <div className="space-y-4">
        <Bone className="h-4 w-32" />
        <Bone className="h-20 w-full rounded-2xl" />
        <Bone className="h-16 w-full rounded-2xl" />
      </div>
    );
  }
  if (!data) {
    const missing = httpStatusOf(session.error) === 404 || httpStatusOf(session.error) === 400;
    return (
      <div className="space-y-4 text-center">
        <div className="space-y-2">
          <h1 className="font-semibold text-lg">{missing ? t("errors.notFoundTitle") : t("title")}</h1>
          <p className="text-muted-foreground text-sm">
            {missing ? t("errors.notFoundText") : practiceError(session.error, t("errors.load"))}
          </p>
        </div>
        {missing ? (
          <Link href={backHref} className="inline-flex h-12 items-center rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90">
            {t("back")}
          </Link>
        ) : (
          <button type="button" onClick={() => void session.refetch()} className="h-12 rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90">
            {t("retry")}
          </button>
        )}
      </div>
    );
  }

  const step = practiceStep(data);
  if (step.kind === "question") {
    // Hands free once the tap has opened the sound and the microphone; the
    // manual screen where the microphone is refused or missing.
    if (!conversation) {
      return <ConversationBegin index={step.index} total={data.questions.length} opening={opening} onBegin={onBegin} />;
    }
    if (conversation.micProblem) {
      return (
        <QuestionStep
          key={`${data.id}-${step.index}`}
          token={token}
          session={data}
          index={step.index}
          maxSeconds={maxSeconds}
          micRefused={conversation.micProblem === "denied"}
        />
      );
    }
    return (
      <ConversationTurn
        key={`${data.id}-${step.index}`}
        token={token}
        session={data}
        index={step.index}
        maxSeconds={maxSeconds}
        conversation={conversation}
        onClose={onRestart}
      />
    );
  }
  return (
    <DebriefView
      token={token}
      session={data}
      sound={conversation}
      slow={slow && pending}
      onRefresh={() => {
        waitingSince.current = Date.now();
        setSlow(false);
        void session.refetch();
      }}
      onRestart={onRestart}
      backHref={backHref}
    />
  );
}
