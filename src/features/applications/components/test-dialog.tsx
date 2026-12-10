"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconCircleCheckFilled, IconCircleXFilled, IconClipboardCheck, IconRefresh } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { TestQuestionsEditor, useTestForm, useTestProblem } from "#/features/offers/components/offer-test-card";
import { answerText, attemptNotes, rightAnswerText } from "#/features/offers/offer-test";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { getMySubscription, mySubscriptionKey } from "#/lib/api/business-controller";
import { externalApplicationsKey } from "#/lib/api/careers-controller";
import { offersKey } from "#/lib/api/offer-controller";
import {
  applicationTestKey,
  getApplicationTest,
  getOfferTest,
  offerTestKey,
  sendTest,
  type ApplicationTest,
  type OfferTestCard,
  type BusinessTestAttempt,
  type TestBadge,
  type TestKind,
} from "#/lib/api/practical-test-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

/**
 * « Test pratique » of a candidate, from the careers page or Rabotka: send the offer's test, then
 * follow it, and once handed in read each answer against the right one.
 */
export function TestDialog({
  open,
  onOpenChange,
  applicationId,
  offerId,
  name,
  jobTitle,
  kind = "careers",
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  offerId: string;
  name: string;
  jobTitle: string;
  /** A careers-page candidate (told by e-mail) or a Rabotka applicant (in the app and on WhatsApp). */
  kind?: TestKind;
}>) {
  const t = useTranslations("offers.candidate.test");
  const card = useQuery({
    queryKey: applicationTestKey(applicationId),
    queryFn: () => getApplicationTest(applicationId, kind),
    enabled: open,
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
        <div className="space-y-1 px-6 pt-6">
          <DialogTitle className="font-semibold text-xl">{t("title")}</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {name} · {jobTitle}
          </DialogDescription>
        </div>
        {!card.data ? (
          <div className="flex justify-center px-6 py-12">
            {card.isError ? <p className="text-destructive text-sm">{t("loadFailed")}</p> : <Loader className="size-5 animate-spin text-muted-foreground" />}
          </div>
        ) : (
          <Content applicationId={applicationId} kind={kind} offerId={offerId} card={card.data} name={name} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Content({
  applicationId,
  kind,
  offerId,
  card,
  name,
  onClose,
}: Readonly<{ applicationId: string; kind: TestKind; offerId: string; card: ApplicationTest; name: string; onClose: () => void }>) {
  const t = useTranslations("offers.candidate.test");
  const canSend = card.blocked === null;
  // Handed in: its result first; « Renvoyer le test » opens the questions.
  const handedIn = card.attempt?.status === "SUBMITTED";
  const [resending, setResending] = useState(false);
  const editing = canSend && (!handedIn || resending);
  // The offer's test (and the others to copy from), to edit before sending.
  const offer = useQuery({ queryKey: offerTestKey(offerId), queryFn: () => getOfferTest(offerId), enabled: editing });

  if (!editing) {
    return (
      <>
        <div className="max-h-[70svh] space-y-4 overflow-y-auto px-6 pt-5 pb-2">
          {card.attempt && card.attempt.status !== "CANCELLED" && <Attempt attempt={card.attempt} />}
          {card.blocked && !handedIn && (
            <p className="rounded-2xl bg-chip-amber p-3.5 text-chip-amber-foreground text-sm leading-relaxed">{card.blocked}</p>
          )}
          <p className="text-muted-foreground text-xs leading-relaxed">{t("private", { name })}</p>
        </div>
        <div className="flex gap-2 px-6 pt-3 pb-6">
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70">
            {t("close")}
          </button>
          {canSend && handedIn && (
            <button
              type="button"
              onClick={() => setResending(true)}
              className="inline-flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-ink font-medium text-white hover:bg-ink/90"
            >
              <IconRefresh className="size-4" />
              {t("sendAgain")}
            </button>
          )}
        </div>
      </>
    );
  }
  if (!offer.data) {
    return (
      <div className="flex justify-center px-6 py-12">
        {offer.isError ? <p className="text-destructive text-sm">{t("loadFailed")}</p> : <Loader className="size-5 animate-spin text-muted-foreground" />}
      </div>
    );
  }
  return <SendForm applicationId={applicationId} kind={kind} offerId={offerId} card={card} offer={offer.data} name={name} onClose={onClose} />;
}

/**
 * « Envoyer le test »: the offer's questions, or the AI's when it has none,
 * to edit before sending. They become the offer's test, so the next
 * candidates get the same ones and their scores compare.
 */
function SendForm({
  applicationId,
  kind,
  offerId,
  card,
  offer,
  name,
  onClose,
}: Readonly<{ applicationId: string; kind: TestKind; offerId: string; card: ApplicationTest; offer: OfferTestCard; name: string; onClose: () => void }>) {
  const t = useTranslations("offers.candidate.test");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const form = useTestForm(offer.test, { empty: true });
  const problem = useTestProblem(form.drafts);
  const { data: subscription } = useQuery({ queryKey: mySubscriptionKey, queryFn: getMySubscription });
  const left = subscription?.entitlements.testsRemaining;
  const usedUp = left === 0;
  const send = useMutation({
    mutationFn: () => sendTest(applicationId, form.value(), kind),
    onSuccess: (next) => {
      queryClient.setQueryData(applicationTestKey(applicationId), next);
      void queryClient.invalidateQueries({ queryKey: offerTestKey(offerId) });
      // The card's chip: the careers-page list, or the offer's applicants.
      void queryClient.invalidateQueries({ queryKey: kind === "careers" ? externalApplicationsKey : [...offersKey, offerId] });
      void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      toast.success(t("sent", { name }));
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: applicationTestKey(applicationId) });
      toast.error(friendlyError(err, t("failed")));
    },
  });

  return (
    <>
      <div className="max-h-[70svh] space-y-5 overflow-y-auto px-6 pt-5 pb-2">
        {card.attempt?.status === "SUBMITTED" ? (
          <p className="rounded-2xl bg-chip-amber p-3.5 text-chip-amber-foreground text-sm leading-relaxed">
            {t("replaces", { name, score: card.attempt.score ?? 0 })}
          </p>
        ) : (
          card.attempt && card.attempt.status !== "CANCELLED" && <Attempt attempt={card.attempt} />
        )}
        <p className="text-muted-foreground text-sm leading-relaxed">{offer.test ? t("check", { name }) : t("checkSuggested", { name })}</p>
        <TestQuestionsEditor offerId={offerId} form={form} others={offer.others} suggestNow={!offer.test} />
        <p className="text-muted-foreground text-xs leading-relaxed">{t("becomesOfferTest")}</p>
        {typeof left === "number" && <p className="text-muted-foreground text-xs">{t("left", { count: left })}</p>}
        <p className="text-muted-foreground text-xs leading-relaxed">{t("private", { name })}</p>
      </div>
      <div className="flex flex-wrap gap-2 px-6 pt-3 pb-6">
        <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70">
          {t("close")}
        </button>
        <button
          type="button"
          onClick={() => send.mutate()}
          disabled={send.isPending || usedUp || problem !== null}
          title={whyNot([send.isPending, "wait"], [usedUp, { say: t("usedUp") }], [problem !== null, { say: problem ?? "" }])}
          className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {send.isPending ? t("sending") : card.attempt ? t("sendAgain") : t("send")}
        </button>
        {problem && form.drafts.length > 0 && <p className="w-full text-muted-foreground text-xs">{problem}</p>}
      </div>
    </>
  );
}

function Attempt({ attempt: a }: Readonly<{ attempt: BusinessTestAttempt }>) {
  const t = useTranslations("offers.candidate.test");
  const tc = useTranslations("offers.candidate");
  const locale = useLocale() as Locale;
  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const number = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 6 }).format;
  if (a.status !== "SUBMITTED" || a.score === null) {
    const date = a.status === "STARTED" && a.startedAt ? day(a.startedAt) : day(a.status === "SENT" ? a.expiresAt : a.sentAt);
    return (
      <p className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">
        {t(`state.${a.status}`, { date })}
        {a.status === "STARTED" && a.leftCount > 0 && ` ${t("ended.left", { count: a.leftCount })}`}
      </p>
    );
  }
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 rounded-2xl bg-page p-4">
        <div>
          <p className="font-semibold text-3xl tabular-nums">
            {a.score}
            <span className="text-base text-muted-foreground">/100</span>
          </p>
          <p className="text-muted-foreground text-xs">{t("points", { points: a.points ?? 0, max: a.maxPoints ?? 0 })}</p>
        </div>
        <p className="text-right text-muted-foreground text-xs">{a.submittedAt && t("handedIn", { date: day(a.submittedAt) })}</p>
      </div>
      {attemptNotes(a.endReason, a.leftCount).map((note) => (
        <p
          key={note}
          className={cn(
            "rounded-2xl p-3.5 text-sm leading-relaxed",
            note === "LEFT_PAGE" ? "bg-chip-amber text-chip-amber-foreground" : "bg-page",
          )}
        >
          {t(`ended.${note}`, { count: a.leftCount })}
        </p>
      ))}
      <ol className="space-y-2">
        {(a.rows ?? []).map((r, i) => {
          const theirs = answerText(r.question, r.answer, tc("yes"), tc("no"));
          return (
            <li key={r.question.label} className="space-y-1 rounded-2xl bg-page p-3 text-sm">
              <p className="flex items-start gap-2 font-medium">
                {r.right ? (
                  <IconCircleCheckFilled className="mt-0.5 size-4 shrink-0 text-chip-green-foreground" aria-label={t("right")} />
                ) : (
                  <IconCircleXFilled className="mt-0.5 size-4 shrink-0 text-destructive" aria-label={t("wrong")} />
                )}
                <span className="min-w-0 flex-1">
                  {i + 1}. {r.question.label}
                </span>
                <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                  {r.points}/{r.question.points}
                </span>
              </p>
              <p className="pl-6 text-xs">
                <span className="text-muted-foreground">{t("theirAnswer")} </span>
                {theirs ?? <span className="text-muted-foreground italic">{t("noAnswer")}</span>}
              </p>
              {!r.right && (
                <p className="pl-6 text-muted-foreground text-xs">
                  {t("expected", { answer: rightAnswerText(r.question, tc("yes"), tc("no"), (min, max) => t("between", { min, max }), number) })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The card's badge: sent, in progress, the points once handed in, or not taken. */
export function TestChip({ badge }: Readonly<{ badge: TestBadge }>) {
  const t = useTranslations("offers.candidate.test");
  if (badge.status === "CANCELLED") return null;
  const done = badge.status === "SUBMITTED" && badge.score !== null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[11px]",
        done ? "bg-chip-green text-chip-green-foreground" : badge.status === "EXPIRED" ? "bg-card text-muted-foreground" : "bg-chip-amber text-chip-amber-foreground",
      )}
    >
      <IconClipboardCheck className="size-3.5" />
      {done ? t("chipScore", { score: badge.score ?? 0 }) : t(`chip.${badge.status}`)}
    </span>
  );
}
