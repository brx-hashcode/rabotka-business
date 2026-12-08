"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconArrowRight, IconCircleCheck, IconClipboardCheck, IconClockX } from "@tabler/icons-react";

import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { CandidateTestCard } from "#/lib/api/practical-test-controller";

/**
 * « Test pratique » on the candidate's status page: what it asks and until
 * when, and the way to the test page. Never their score.
 */
export function TestCard({ token, business, test }: Readonly<{ token: string; business: string; test: CandidateTestCard }>) {
  const t = useTranslations("careers.status.test");
  const locale = useLocale() as Locale;
  const day = new Date(test.expiresAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const href = `/carrieres/suivi/${encodeURIComponent(token)}/test`;

  if (test.state === "DONE" || test.state === "CLOSED") {
    const done = test.state === "DONE";
    const Icon = done ? IconCircleCheck : IconClockX;
    return (
      <section className="flex items-start gap-3 rounded-3xl bg-card p-6 sm:p-7">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${done ? "bg-chip-green text-chip-green-foreground" : "bg-page text-muted-foreground"}`}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">{t("title", { business })}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{done ? t("done", { business }) : t("closed")}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-[#0f2414]">
          <IconClipboardCheck className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-lg leading-tight">{t("title", { business })}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {test.state === "STARTED"
              ? t("started")
              : t("body", { count: test.questions, limit: test.timeLimitMinutes ?? 0, date: day })}
          </p>
        </div>
      </div>
      <Link
        href={href}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90"
      >
        {test.state === "STARTED" ? t("resume") : t("open")}
        <IconArrowRight className="size-4" />
      </Link>
    </section>
  );
}
