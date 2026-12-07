"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconArrowBackUp,
  IconArrowRight,
  IconCalendarEvent,
  IconCheck,
  IconCircleCheck,
  IconCircleX,
  IconHourglassHigh,
  IconInbox,
  IconLock,
  IconMapPin,
  IconPhone,
  IconVideo,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { BusinessLockup } from "#/components/business-lockup";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import {
  candidateStatusKey,
  getCandidateStatus,
  withdrawApplication,
  type CandidateStatus,
  type CandidateStatusView,
} from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn, getInitials } from "#/lib/utils";

import { sortInterviews, statusStep, statusTone } from "../candidate-status";

const STATUS_ICON: Record<CandidateStatus, typeof IconInbox> = {
  RECEIVED: IconInbox,
  REVIEWING: IconHourglassHigh,
  RETAINED: IconCircleCheck,
  NOT_RETAINED: IconCircleX,
  CLOSED: IconLock,
  WITHDRAWN: IconArrowBackUp,
};

const TONE = {
  open: "bg-chip-amber text-chip-amber-foreground",
  good: "bg-chip-green text-chip-green-foreground",
  ended: "bg-page text-muted-foreground",
} as const;

const MODE_ICON = { IN_PERSON: IconMapPin, PHONE: IconPhone, VIDEO: IconVideo } as const;

/**
 * An outside candidate's own page, from the link in each e-mail: the offer,
 * where their application stands in their words, their interviews, and
 * « Retirer ma candidature » while nobody has decided. Withdrawing takes a
 * second click, so a mail scanner opening the link changes nothing.
 */
export function CandidateStatusPage({
  token,
  initial,
}: Readonly<{
  token: string;
  /** Read by the server: null when the link isn't valid, undefined when it couldn't be read. */
  initial: CandidateStatusView | null | undefined;
}>) {
  const t = useTranslations("careers.status");
  const query = useQuery({
    queryKey: candidateStatusKey(token),
    queryFn: () => getCandidateStatus(token),
    initialData: initial ?? undefined,
    // A link the server found invalid stays so: no retry storm.
    enabled: initial !== null,
    retry: false,
  });

  return (
    <main className="min-h-svh bg-page px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-lg space-y-4">
        <div className="flex justify-center pb-2">
          <BusinessLockup compact />
        </div>
        {initial === null || (query.isError && !query.data) ? (
          <section className="space-y-2 rounded-3xl bg-card p-6 sm:p-8">
            <h1 className="font-semibold text-xl">{initial === null ? t("invalidTitle") : t("eyebrow")}</h1>
            <p className="text-muted-foreground text-sm leading-relaxed">{initial === null ? t("invalid") : t("unavailable")}</p>
          </section>
        ) : !query.data ? (
          <section className="flex justify-center rounded-3xl bg-card p-10">
            <Loader className="size-5 animate-spin text-muted-foreground" />
          </section>
        ) : (
          <StatusView token={token} view={query.data} />
        )}
        <p className="flex items-center justify-center gap-1.5 pt-2 text-center text-muted-foreground text-xs">
          <IconLock className="size-3.5 shrink-0" />
          {t("private")}
        </p>
        <p className="text-center text-muted-foreground text-xs">Rabotka · www.rabotka.work</p>
      </div>
    </main>
  );
}

function StatusView({ token, view }: Readonly<{ token: string; view: CandidateStatusView }>) {
  const t = useTranslations("careers.status");
  const locale = useLocale() as Locale;
  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });
  const business = view.business.name;
  const StatusIcon = STATUS_ICON[view.status];
  const tone = statusTone(view.status);
  const step = statusStep(view.status);
  const decided = step === 2;
  const steps = [t("steps.received"), t("steps.reviewing"), decided ? t(`label.${view.status}`) : t("steps.answer")];

  return (
    <>
      {/* The offer and who it is with. */}
      <section className="space-y-4 rounded-3xl bg-card p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <Avatar className="size-12 shrink-0 rounded-xl">
            {view.business.logoUrl && <AvatarImage src={view.business.logoUrl} alt="" className="bg-card object-contain" />}
            <AvatarFallback className="rounded-xl bg-brand-lime font-semibold text-[#0f2414]">{getInitials(business)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs">{t("eyebrow")}</p>
            <p className="truncate font-medium text-sm">{business}</p>
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="font-semibold text-xl leading-snug sm:text-2xl">{view.offer.title}</h1>
          <p className="text-muted-foreground text-sm">
            {[view.offer.isRemote ? t("remote") : view.offer.city, t("appliedOn", { date: day(view.appliedAt) })].filter(Boolean).join(" · ")}
          </p>
        </div>
      </section>

      {/* Where it stands. */}
      <section className="space-y-5 rounded-3xl bg-card p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl", TONE[tone])}>
            <StatusIcon className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="font-semibold text-lg leading-tight">
              {t(`label.${view.status}`)}
              {view.decidedAt && <span className="ml-1.5 font-normal text-muted-foreground text-sm">{t("on", { date: day(view.decidedAt) })}</span>}
            </p>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {t(`says.${view.status}`, { business })}
            </p>
          </div>
        </div>
        <ol className="grid grid-cols-3 gap-2" aria-label={t("eyebrow")}>
          {steps.map((label, i) => {
            const reached = i <= step;
            const current = i === step;
            return (
              <li key={i} className="space-y-1.5" aria-current={current ? "step" : undefined}>
                <span
                  className={cn(
                    "block h-1.5 rounded-full",
                    reached ? (current && decided ? (tone === "good" ? "bg-chip-green-foreground" : "bg-muted-foreground/60") : "bg-ink dark:bg-foreground") : "bg-page",
                  )}
                />
                <span className={cn("block text-xs", current ? "font-medium text-foreground" : reached ? "text-foreground" : "text-muted-foreground")}>
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {view.interviews.length > 0 && <Interviews view={view} />}

      {view.canWithdraw && <Withdraw token={token} business={business} />}

      {view.business.slug && (
        <Link
          href={`/carrieres/${encodeURIComponent(view.business.slug)}`}
          className="flex items-center justify-between gap-3 rounded-3xl bg-card px-6 py-4 font-medium text-sm hover:bg-card/70"
        >
          {t("seeOffers", { business })}
          <IconArrowRight className="size-4 shrink-0" />
        </Link>
      )}
    </>
  );
}

function Interviews({ view }: Readonly<{ view: CandidateStatusView }>) {
  const t = useTranslations("careers.status");
  const locale = useLocale() as Locale;
  const list = sortInterviews(view.interviews);
  return (
    <section className="space-y-3 rounded-3xl bg-card p-6 sm:p-7">
      <p className="flex items-center gap-2 font-semibold">
        <IconCalendarEvent className="size-5" />
        {t("interviews")}
      </p>
      <ul className="space-y-2">
        {list.map((i) => {
          const at = new Date(i.startsAt);
          const Icon = MODE_ICON[i.mode];
          return (
            <li key={i.startsAt} className={cn("flex items-start gap-3 rounded-2xl bg-page p-3.5", i.past && "opacity-70")}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium text-sm first-letter:uppercase">
                  {t("interviewWhen", {
                    date: at.toLocaleDateString(INTL_LOCALE[locale], { weekday: "long", day: "numeric", month: "long" }),
                    time: at.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }),
                    minutes: i.durationMinutes,
                  })}
                </p>
                <p className="text-muted-foreground text-xs">{[t(`mode.${i.mode}`), i.location].filter(Boolean).join(" · ")}</p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 font-medium text-xs",
                  i.past
                    ? "bg-card text-muted-foreground"
                    : i.status === "CONFIRMED"
                      ? "bg-chip-green text-chip-green-foreground"
                      : i.status === "DECLINED"
                        ? "bg-card text-muted-foreground"
                        : "bg-chip-amber text-chip-amber-foreground",
                )}
              >
                {i.past ? t("past") : t(`interviewStatus.${i.status}`)}
              </span>
            </li>
          );
        })}
      </ul>
      {list.some((i) => !i.past) && <p className="text-muted-foreground text-xs leading-relaxed">{t("interviewHint")}</p>}
    </section>
  );
}

function Withdraw({ token, business }: Readonly<{ token: string; business: string }>) {
  const t = useTranslations("careers.status.withdraw");
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const withdraw = useMutation({
    mutationFn: () => withdrawApplication(token),
    onSuccess: (next) => queryClient.setQueryData(candidateStatusKey(token), next),
  });
  return (
    <section className="space-y-3 rounded-3xl bg-card p-6 sm:p-7">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-page px-5 font-medium text-sm hover:bg-page/70"
        >
          <IconArrowBackUp className="size-4" />
          {t("button")}
        </button>
      ) : (
        <>
          <p className="font-semibold">{t("title")}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{t("body", { business })}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={withdraw.isPending}
              title={whyNot([withdraw.isPending, "wait"])}
              onClick={() => withdraw.mutate()}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-destructive px-5 font-medium text-sm text-white disabled:opacity-50"
            >
              {withdraw.isPending ? <Loader className="size-4 animate-spin" /> : <IconCheck className="size-4" />}
              {t("confirm")}
            </button>
            <button
              type="button"
              disabled={withdraw.isPending}
              title={whyNot([withdraw.isPending, "wait"])}
              onClick={() => setConfirming(false)}
              className="h-11 rounded-full px-5 text-muted-foreground text-sm hover:text-foreground"
            >
              {t("cancel")}
            </button>
          </div>
          {withdraw.isError && <p className="text-destructive text-sm">{friendlyError(withdraw.error, t("failed"))}</p>}
        </>
      )}
    </section>
  );
}
