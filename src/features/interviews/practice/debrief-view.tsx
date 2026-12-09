"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconAlertTriangle, IconArrowLeft, IconBulb, IconCheck, IconChevronDown, IconRefresh, IconTrendingUp } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import type { PracticeSession } from "#/lib/api/interview-practice-controller";
import { cn } from "#/lib/utils";
import { whenParts } from "../when";
import type { Sound } from "./conversation-audio";
import { DebriefVoice } from "./debrief-voice";
import { SCORE_TONE } from "./practice-card";
import { scoreTone } from "./practice-state";

const BIG = "inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-6 font-semibold text-base transition-colors";

/**
 * A session's debrief, phone first: the score, the debrief said aloud, then
 * for each question one flat block — the question, the answer (folded),
 * what works and what to improve one under the other (side by side from md
 * up) — and the tips. While it is written, or when it could not be, the
 * answers are shown alone.
 */
export function DebriefView({
  token,
  session,
  slow,
  sound,
  onRefresh,
  onRestart,
  backHref,
}: Readonly<{
  token: string;
  session: PracticeSession;
  /** Still writing after a long while: polling stopped. */
  slow: boolean;
  /** The session's sound, unlocked by its tap: the debrief is said at once. */
  sound: Sound | null;
  onRefresh: () => void;
  onRestart: () => void;
  backHref: string;
}>) {
  const t = useTranslations("interviewPractice.debrief");
  const locale = useLocale();
  const d = session.debrief;
  const when = whenParts(session.finishedAt ?? session.createdAt, locale);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-semibold text-xl tracking-tight sm:text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("date", { date: when.dateInline })}</p>
      </div>

      {d ? (
        <>
          <div className="flex justify-center py-2">
            <span
              role="img"
              aria-label={t("scoreLabel", { score: d.score })}
              className={cn("flex size-28 flex-col items-center justify-center rounded-full sm:size-32", SCORE_TONE[scoreTone(d.score)])}
            >
              <span className="font-semibold text-4xl tabular-nums leading-none sm:text-5xl">{d.score}</span>
              <span className="pt-1 text-xs">{t("scoreOf")}</span>
            </span>
          </div>
          <DebriefVoice token={token} sessionId={session.id} language={session.language} debrief={d} sound={sound} />
        </>
      ) : session.debriefStatus === "FAILED" ? (
        <p className="flex gap-3 rounded-2xl bg-destructive/8 p-4 text-destructive text-sm">
          <IconAlertTriangle className="mt-0.5 size-5 shrink-0" />
          {t("failed")}
        </p>
      ) : slow ? (
        <div className="space-y-3 rounded-2xl bg-page p-4">
          <p className="text-sm">{t("slow")}</p>
          <button type="button" onClick={onRefresh} className="inline-flex h-11 items-center gap-2 rounded-full bg-card px-5 font-medium text-sm">
            <IconRefresh className="size-4" />
            {t("refresh")}
          </button>
        </div>
      ) : (
        <div role="status" className="flex items-center gap-4 rounded-2xl bg-page p-4">
          <Loader className="size-7 shrink-0 animate-spin" />
          <div className="min-w-0">
            <p className="font-semibold">{t("writing")}</p>
            <p className="text-muted-foreground text-sm">{t("writingHint")}</p>
          </div>
        </div>
      )}

      <ol className="space-y-3">
        {session.questions.map((q) => (
          <Answer key={q.index} question={q} feedback={d?.answers[q.index]} />
        ))}
      </ol>

      {d && d.tips.length > 0 && (
        <section className="space-y-3 rounded-2xl bg-page p-4 sm:p-5">
          <h2 className="flex items-center gap-2.5 font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414]">
              <IconBulb className="size-4" />
            </span>
            {t("tips")}
          </h2>
          <ul className="space-y-2.5 text-sm leading-relaxed">
            {d.tips.map((tip) => (
              <li key={tip} className="flex gap-2.5">
                <IconCheck className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-2 pt-2">
        <button type="button" onClick={onRestart} className={cn(BIG, "bg-ink text-white hover:bg-ink/90")}>
          <IconRefresh className="size-5" />
          {t("restart")}
        </button>
        <Link href={backHref} className={cn(BIG, "bg-page hover:bg-page/70")}>
          <IconArrowLeft className="size-5" />
          {t("backToInvite")}
        </Link>
      </div>
    </div>
  );
}

/** One question: a flat block, nothing nested in a card. */
function Answer({
  question: q,
  feedback,
}: Readonly<{ question: PracticeSession["questions"][number]; feedback?: { good: string; improve: string } }>) {
  const t = useTranslations("interviewPractice.debrief");
  const [open, setOpen] = useState(false);
  const transcript = q.answer?.transcript.trim();
  return (
    <li className="space-y-3 rounded-2xl bg-page p-4 sm:p-5">
      <div className="space-y-1">
        <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">{t("questionN", { n: q.index + 1 })}</p>
        <h3 className="break-words font-semibold text-base leading-snug">{q.text}</h3>
      </div>

      {q.answer && (
        <div>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="-ml-1 inline-flex h-10 items-center gap-1.5 px-1 font-medium text-sm underline-offset-2 hover:underline"
          >
            <IconChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
            {open ? t("hideAnswer") : t("showAnswer")}
          </button>
          {open && (
            <p className="whitespace-pre-line break-words pt-1 pl-6 text-muted-foreground text-sm leading-relaxed">
              {transcript || t("noSpeech")}
            </p>
          )}
        </div>
      )}

      {feedback && (
        <div className="space-y-3 md:grid md:grid-cols-2 md:gap-5 md:space-y-0">
          <section className="space-y-1">
            <h4 className="flex items-center gap-1.5 font-semibold text-chip-green-foreground text-sm">
              <IconCheck className="size-4 shrink-0" />
              {t("good")}
            </h4>
            <p className="break-words text-sm leading-relaxed">{feedback.good}</p>
          </section>
          <section className="space-y-1">
            <h4 className="flex items-center gap-1.5 font-semibold text-chip-amber-foreground text-sm">
              <IconTrendingUp className="size-4 shrink-0" />
              {t("improve")}
            </h4>
            <p className="break-words text-sm leading-relaxed">{feedback.improve}</p>
          </section>
        </div>
      )}
    </li>
  );
}
