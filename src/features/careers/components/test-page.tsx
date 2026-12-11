"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconAlertTriangle, IconArrowLeft, IconCircleCheck, IconClockHour4, IconClockX, IconLock } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { BusinessLockup } from "#/components/business-lockup";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { friendlyError } from "#/lib/api/friendly-error";
import {
  candidateTestKey,
  getCandidateTest,
  leaveCandidateTest,
  saveCandidateTest,
  startCandidateTest,
  submitCandidateTest,
  type CandidateTestQuestion,
  type CandidateTestView,
} from "#/lib/api/practical-test-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { cn, getInitials } from "#/lib/utils";

import { leaveWarning, LOW_TIME_MS, remainingText, unanswered } from "../test-timer";

const SAVE_DELAY_MS = 800;

/**
 * « Test pratique », from the candidate's status page. Before « Commencer »:
 * how many questions and how long. Once started: the questions, saved as
 * they go, and the time left. Leaving the page (tab, app, reload) counts: the
 * first time is a warning, the second ends the test. Then: thanks, never the
 * score.
 */
export function TestPage({ token, initial }: Readonly<{ token: string; initial: CandidateTestView | null | undefined }>) {
  const t = useTranslations("careers.test");
  const query = useQuery({
    queryKey: candidateTestKey(token),
    queryFn: () => getCandidateTest(token),
    initialData: initial ?? undefined,
    enabled: initial !== null,
    retry: false,
    // Answers are saved as typed: a refetch must not wipe what is on screen.
    refetchOnWindowFocus: false,
    // A reload counts as leaving: what the server just read may predate it.
    refetchOnMount: "always",
  });
  const view = query.data;
  const back = `/careers/status/${encodeURIComponent(token)}`;

  return (
    <main className="min-h-svh bg-page px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-xl space-y-4">
        <div className="flex justify-center pb-2">
          <BusinessLockup compact />
        </div>
        {initial === null || (query.isError && !view) ? (
          <section className="space-y-2 rounded-3xl bg-card p-5 sm:p-8">
            <h1 className="font-semibold text-xl">{t("invalidTitle")}</h1>
            <p className="text-muted-foreground text-sm leading-relaxed">{initial === null ? t("invalid") : t("unavailable")}</p>
          </section>
        ) : !view ? (
          <section className="flex justify-center rounded-3xl bg-card p-10">
            <Loader className="size-5 animate-spin text-muted-foreground" />
          </section>
        ) : (
          <>
            <Header view={view} />
            {view.state === "TODO" && <Intro token={token} view={view} />}
            {view.state === "STARTED" && view.questions && (
              <Running token={token} view={view} questions={view.questions} initialAnswers={view.answers ?? []} />
            )}
            {(view.state === "DONE" || view.state === "CLOSED") && <Ended view={view} />}
          </>
        )}
        {/* Not while taking it: going back counts as leaving. */}
        {view?.state !== "STARTED" && (
          <Link href={back} className="flex items-center justify-center gap-1.5 pt-2 text-muted-foreground text-sm hover:text-foreground">
            <IconArrowLeft className="size-4" />
            {t("back")}
          </Link>
        )}
        <p className="flex items-center justify-center gap-1.5 text-center text-muted-foreground text-xs">
          <IconLock className="size-3.5 shrink-0" />
          {t("private")}
        </p>
      </div>
    </main>
  );
}

function Header({ view }: Readonly<{ view: CandidateTestView }>) {
  const t = useTranslations("careers.test");
  return (
    <section className="flex items-center gap-3 rounded-3xl bg-card p-5">
      <Avatar className="size-11 shrink-0 rounded-xl">
        {view.business.logoUrl && <AvatarImage src={view.business.logoUrl} alt="" className="bg-card object-contain" />}
        <AvatarFallback className="rounded-xl bg-brand-lime font-semibold text-[#0f2414]">{getInitials(view.business.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate font-medium text-sm">{view.business.name}</p>
        <p className="truncate text-muted-foreground text-xs">{t("eyebrow", { job: view.jobTitle })}</p>
      </div>
    </section>
  );
}

function Intro({ token, view }: Readonly<{ token: string; view: CandidateTestView }>) {
  const t = useTranslations("careers.test");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const start = useMutation({
    mutationFn: () => startCandidateTest(token),
    onSuccess: (next) => queryClient.setQueryData(candidateTestKey(token), next),
    onError: () => void queryClient.invalidateQueries({ queryKey: candidateTestKey(token) }),
  });
  const day = new Date(view.expiresAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const rules = [
    t("rules.stayOnPage"),
    t("rules.count", { count: view.questionCount }),
    view.timeLimitMinutes ? t("rules.time", { minutes: view.timeLimitMinutes }) : t("rules.noTime"),
    t("rules.saved"),
    t("rules.once"),
  ];
  return (
    <section className="space-y-5 rounded-3xl bg-card p-5 sm:p-8">
      <div className="space-y-2">
        <h1 className="font-semibold text-xl leading-tight">{t("title", { business: view.business.name })}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">{t("until", { date: day })}</p>
      </div>
      <ul className="space-y-2 rounded-2xl bg-page p-4 text-sm">
        {rules.map((r) => (
          <li key={r} className="flex gap-2">
            <span aria-hidden className="text-muted-foreground">
              •
            </span>
            {r}
          </li>
        ))}
      </ul>
      {start.isError && <p className="text-destructive text-sm">{friendlyError(start.error, t("failed"))}</p>}
      <button
        type="button"
        onClick={() => start.mutate()}
        disabled={start.isPending}
        title={whyNot([start.isPending, "wait"])}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-40"
      >
        {start.isPending && <Loader className="size-4 animate-spin" />}
        {t("start")}
      </button>
    </section>
  );
}

function Running({
  token,
  view,
  questions,
  initialAnswers,
}: Readonly<{ token: string; view: CandidateTestView; questions: CandidateTestQuestion[]; initialAnswers: (string | null)[] }>) {
  const t = useTranslations("careers.test");
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<string[]>(() => questions.map((_, i) => initialAnswers[i] ?? ""));
  const [confirming, setConfirming] = useState(false);
  const [left, setLeft] = useState<number | null>(() => (view.deadlineAt ? new Date(view.deadlineAt).getTime() - Date.now() : null));
  const dirty = useRef(false);
  // The departures already read in the warning (a reload counts as one too).
  const [seen, setSeen] = useState(0);
  // The answers as they are now, for the message sent as the page hides.
  const latest = useRef(answers);
  useEffect(() => {
    latest.current = answers;
  }, [answers]);

  const save = useMutation({ mutationFn: (a: string[]) => saveCandidateTest(token, a) });
  const submit = useMutation({
    mutationFn: () => submitCandidateTest(token, answers),
    onSuccess: (next) => queryClient.setQueryData(candidateTestKey(token), next),
    // The time ran out meanwhile: the page shows what the server made of it.
    onError: () => void queryClient.invalidateQueries({ queryKey: candidateTestKey(token) }),
  });

  // Saved a moment after each change, so leaving the page loses nothing.
  useEffect(() => {
    if (!dirty.current) return;
    const id = setTimeout(() => save.mutate(answers), SAVE_DELAY_MS);
    return () => clearTimeout(id);
    // `save` is stable enough: only a change of answers saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);

  // The clock; at zero the server grades what was saved.
  useEffect(() => {
    if (!view.deadlineAt) return;
    const end = new Date(view.deadlineAt).getTime();
    const id = setInterval(() => {
      const ms = end - Date.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(id);
        // A last save, then the page as the server now sees it.
        void saveCandidateTest(token, answers)
          .catch(() => undefined)
          .finally(() => void queryClient.invalidateQueries({ queryKey: candidateTestKey(token) }));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [view.deadlineAt, token, answers, queryClient]);

  // Handing in: hiding the page meanwhile is not leaving the test.
  const handingIn = useRef(false);
  useEffect(() => {
    handingIn.current = submit.isPending;
  }, [submit.isPending]);

  // Leaving the page: told to the server as it hides (answers kept); on
  // return, the page as the server now sees it — warned, or ended. Going to
  // another of our pages (the browser's « back ») hides nothing, so it is
  // read from the address as this one goes.
  useEffect(() => {
    const path = window.location.pathname;
    let sent: Promise<unknown> | null = null;
    const leave = () => {
      if (handingIn.current) return;
      sent ??= leaveCandidateTest(token, latest.current)
        .then((next) => queryClient.setQueryData(candidateTestKey(token), next))
        .catch(() => undefined);
    };
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        leave();
        return;
      }
      const after = sent ?? Promise.resolve();
      sent = null;
      void after.then(() => queryClient.invalidateQueries({ queryKey: candidateTestKey(token) }));
    };
    document.addEventListener("visibilitychange", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      if (window.location.pathname !== path) leave();
    };
  }, [token, queryClient]);

  const set = (i: number, value: string) => {
    dirty.current = true;
    setAnswers((all) => all.map((a, j) => (j === i ? value : a)));
  };
  const blank = unanswered(answers);
  const low = left !== null && left <= LOW_TIME_MS;
  const warned = view.leftCount > 0;

  return (
    <>
      <Dialog open={leaveWarning(view.leftCount, view.leaveLimit, seen)} onOpenChange={(open) => !open && setSeen(view.leftCount)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-4 rounded-3xl border-0 bg-card p-6 shadow-soft sm:p-7">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-chip-amber text-chip-amber-foreground">
            <IconAlertTriangle className="size-5" />
          </span>
          <DialogTitle className="font-semibold text-xl">{t("leftTitle")}</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm leading-relaxed">{t("left")}</DialogDescription>
          <button
            type="button"
            onClick={() => setSeen(view.leftCount)}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90"
          >
            {t("leftOk")}
          </button>
        </DialogContent>
      </Dialog>
      <div className="sticky top-3 z-10 flex items-center justify-between gap-3 rounded-2xl bg-card/95 px-4 py-3 shadow-soft backdrop-blur">
        <span className="text-muted-foreground text-xs">
          {save.isPending ? t("saving") : save.isSuccess ? t("saved") : t("answered", { done: answers.length - blank, total: answers.length })}
          {warned && <span className="block text-chip-amber-foreground">{t("leftOnce")}</span>}
        </span>
        {left !== null ? (
          <span
            role="timer"
            aria-label={t("timeLeft")}
            className={cn("inline-flex items-center gap-1.5 font-semibold tabular-nums", low ? "text-destructive" : "text-foreground")}
          >
            <IconClockHour4 className="size-4" />
            {remainingText(left)}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">{t("noTimeShort")}</span>
        )}
      </div>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.label} className="space-y-3 rounded-3xl bg-card p-5 sm:p-6">
            <p className="font-medium leading-snug">
              <span className="text-muted-foreground">{i + 1}. </span>
              {q.label}
            </p>
            {q.kind === "CHOICE" && (
              <div role="radiogroup" aria-label={q.label} className="space-y-2">
                {q.options.map((o, j) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={answers[i] === String(j)}
                    onClick={() => set(i, String(j))}
                    className={cn(
                      "flex min-h-11 w-full items-center rounded-xl px-4 py-2.5 text-left text-sm transition-colors",
                      answers[i] === String(j) ? "bg-selected font-medium text-selected-foreground" : "bg-page hover:bg-page/70",
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            {q.kind === "YES_NO" && (
              <div role="radiogroup" aria-label={q.label} className="flex gap-2">
                {(["yes", "no"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={answers[i] === v}
                    onClick={() => set(i, v)}
                    className={cn(
                      "h-11 flex-1 rounded-xl font-medium text-sm transition-colors",
                      answers[i] === v ? "bg-selected text-selected-foreground" : "bg-page hover:bg-page/70",
                    )}
                  >
                    {t(v)}
                  </button>
                ))}
              </div>
            )}
            {q.kind === "NUMBER" && (
              <input
                value={answers[i]}
                onChange={(e) => set(i, e.target.value)}
                inputMode="decimal"
                maxLength={40}
                aria-label={q.label}
                placeholder={t("numberPlaceholder")}
                // As wide as the choices above and below it, the figure set apart once typed.
                className={cn(
                  "block min-h-11 w-full rounded-xl px-4 py-2.5 text-sm tabular-nums outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  answers[i]?.trim() ? "bg-selected font-medium text-selected-foreground" : "bg-page",
                )}
              />
            )}
          </li>
        ))}
      </ol>

      <section className="space-y-3 rounded-3xl bg-card p-5 sm:p-6">
        {confirming && blank > 0 && <p className="text-sm">{t("confirmBlank", { count: blank })}</p>}
        {submit.isError && <p className="text-destructive text-sm">{friendlyError(submit.error, t("failed"))}</p>}
        <button
          type="button"
          onClick={() => (blank > 0 && !confirming ? setConfirming(true) : submit.mutate())}
          disabled={submit.isPending}
          title={whyNot([submit.isPending, "wait"])}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {submit.isPending && <Loader className="size-4 animate-spin" />}
          {confirming && blank > 0 ? t("submitAnyway") : t("submit")}
        </button>
      </section>
    </>
  );
}

function Ended({ view }: Readonly<{ view: CandidateTestView }>) {
  const t = useTranslations("careers.test");
  const done = view.state === "DONE";
  const leftPage = view.endedBy === "LEFT_PAGE";
  const Icon = leftPage ? IconAlertTriangle : done ? IconCircleCheck : IconClockX;
  return (
    <section className="flex items-start gap-3 rounded-3xl bg-card p-5 sm:p-7">
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-2xl",
          leftPage ? "bg-chip-amber text-chip-amber-foreground" : done ? "bg-chip-green text-chip-green-foreground" : "bg-page text-muted-foreground",
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 space-y-1">
        <p className="font-semibold">{leftPage ? t("leftEndedTitle") : done ? t("doneTitle") : t("closedTitle")}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {leftPage ? t("leftEnded", { business: view.business.name }) : done ? t("done", { business: view.business.name }) : t("closed")}
        </p>
      </div>
    </section>
  );
}
