"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { IconChevronRight, IconMicrophone } from "@tabler/icons-react";

import { getPracticeState, practiceStateKey } from "#/lib/api/interview-practice-controller";
import { cn } from "#/lib/utils";
import { shortDate } from "../when";
import { PracticeActions, practiceHref } from "./practice-actions";
import { finishedSessions, scoreTone, showPracticeCard } from "./practice-state";

export const SCORE_TONE = {
  good: "bg-chip-green text-chip-green-foreground",
  fair: "bg-chip-amber text-chip-amber-foreground",
  low: "bg-destructive/10 text-destructive",
} as const;

/**
 * « S'entraîner à l'entretien » on the invitation: what it is, what can be
 * done now, and the past sessions, each opening its debrief. Nothing when
 * the practice is closed and was never used (or could not be read).
 */
export function PracticeCard({ token }: Readonly<{ token: string }>) {
  const t = useTranslations("interviewPractice");
  const locale = useLocale();
  const state = useQuery({ queryKey: practiceStateKey(token), queryFn: () => getPracticeState(token), retry: false });
  const s = state.data;
  if (!s || !showPracticeCard(s)) return null;
  const done = finishedSessions(s);

  return (
    <section aria-labelledby="practice-title" className="space-y-5 rounded-3xl bg-card p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-[#0f2414]">
          <IconMicrophone className="size-6" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id="practice-title" className="font-semibold text-lg leading-snug">
            {t("title")}
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">{t("card.text", { count: s.questions })}</p>
        </div>
      </div>

      <PracticeActions token={token} state={s} />

      {done.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">{t("card.sessions")}</h3>
          <ul className="space-y-2">
            {done.map((x) => (
              <li key={x.id}>
                <Link
                  href={practiceHref(token, x.id)}
                  className="flex min-h-14 items-center gap-3 rounded-2xl bg-page px-4 py-3 text-sm transition-colors hover:bg-page/70"
                >
                  <span className="min-w-0 flex-1 font-medium">{t("card.session", { date: shortDate(x.createdAt, locale) })}</span>
                  {x.score !== null ? (
                    <span className={cn("rounded-full px-2.5 py-1 font-semibold text-xs tabular-nums", SCORE_TONE[scoreTone(x.score)])}>
                      {t("card.score", { score: x.score })}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">{t("card.noScore")}</span>
                  )}
                  <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
