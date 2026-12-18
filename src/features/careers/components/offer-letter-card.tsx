"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconCircleCheck, IconCircleX, IconClockX, IconFileCertificate, IconFileTypePdf } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { answerOfferLetter, candidateStatusKey, type OfferLetter } from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

/**
 * « Proposition d'emploi » on the candidate's status page: the terms, the
 * PDF, and « J'accepte » / « Je refuse » with an optional word. Accepting
 * retains the application; the page then shows it retained.
 */
export function OfferLetterCard({ token, business, letter }: Readonly<{ token: string; business: string; letter: OfferLetter }>) {
  const t = useTranslations("careers.status.offerLetter");
  const tLabels = useTranslations("labels");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<"accept" | "decline" | null>(null);
  const [message, setMessage] = useState("");
  const answer = useMutation({
    mutationFn: (accept: boolean) => answerOfferLetter(token, accept, message.trim()),
    // The whole page as it now stands: retained once accepted.
    onSuccess: (next) => queryClient.setQueryData(candidateStatusKey(token), next),
    onError: () => void queryClient.invalidateQueries({ queryKey: candidateStatusKey(token) }),
  });
  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });
  const pdfUrl = `/api/v1/public/careers/status/${encodeURIComponent(token)}/offer-letter.pdf`;
  const pdfLink = (
    <a
      href={pdfUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 font-medium text-sm underline-offset-4 hover:underline"
    >
      <IconFileTypePdf className="size-4 shrink-0" />
      {t("pdf")}
    </a>
  );

  if (letter.status !== "SENT") {
    const look = {
      ACCEPTED: { icon: IconCircleCheck, tone: "bg-chip-green text-chip-green-foreground", text: t("accepted", { business, date: day(letter.answeredAt ?? letter.sentAt) }) },
      DECLINED: { icon: IconCircleX, tone: "bg-page text-muted-foreground", text: t("declined", { date: day(letter.answeredAt ?? letter.sentAt) }) },
      EXPIRED: { icon: IconClockX, tone: "bg-page text-muted-foreground", text: t("expired", { date: day(letter.expiresAt) }) },
      CANCELLED: { icon: IconClockX, tone: "bg-page text-muted-foreground", text: "" },
    }[letter.status];
    const Icon = look.icon;
    return (
      <section className="flex items-start gap-3 rounded-3xl bg-card p-5 sm:p-7">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${look.tone}`}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-2">
          <p className="font-semibold">{t("title", { business })}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{look.text}</p>
          {letter.status === "ACCEPTED" && pdfLink}
        </div>
      </section>
    );
  }

  const rows: [string, string][] = [
    [t("position"), letter.position],
    [t("contractType"), tLabels(`employmentType.${letter.contractType}`)],
    [
      t("startDate"),
      letter.startDate
        ? new Date(`${letter.startDate}T00:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        : t("toAgree"),
    ],
    ...stated(t("hours"), letter.hours),
    [t("pay"), letter.pay ?? t("toAgree")],
    ...stated(t("benefits"), letter.benefits),
    ...stated(t("paidLeave"), letter.paidLeave),
    ...stated(t("probation"), letter.probation),
  ];

  return (
    <section className="space-y-4 rounded-3xl bg-card p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-[#0f2414]">
          <IconFileCertificate className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-lg leading-tight">{t("title", { business })}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{t("body", { date: day(letter.expiresAt) })}</p>
        </div>
      </div>

      <dl className="divide-y divide-card rounded-2xl bg-page px-4 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap text-right font-medium">{v}</dd>
          </div>
        ))}
        {letter.conditions && (
          <div className="space-y-1 py-2.5">
            <dt className="text-muted-foreground">{t("conditions")}</dt>
            <dd className="whitespace-pre-wrap">{letter.conditions}</dd>
          </div>
        )}
      </dl>
      {pdfLink}

      {choice === null ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => setChoice("accept")}
            className="h-12 flex-1 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90"
          >
            {t("accept")}
          </button>
          <button type="button" onClick={() => setChoice("decline")} className="h-12 flex-1 rounded-full bg-page font-medium text-sm hover:bg-page/70">
            {t("decline")}
          </button>
        </div>
      ) : (
        <form
          className="space-y-3 rounded-2xl bg-page p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!answer.isPending) answer.mutate(choice === "accept");
          }}
        >
          <p className="font-medium text-sm">{choice === "accept" ? t("confirmAccept", { business }) : t("confirmDecline", { business })}</p>
          <label className="block space-y-1.5">
            <span className="text-muted-foreground text-xs">{t("message")}</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full rounded-xl bg-card px-4 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          {answer.isError && <p className="text-destructive text-sm">{friendlyError(answer.error, t("failed"))}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setChoice(null)}
              disabled={answer.isPending}
              title={whyNot([answer.isPending, "wait"])}
              className="h-11 flex-1 rounded-full bg-card font-medium text-sm hover:bg-card/70"
            >
              {t("back")}
            </button>
            <button
              type="submit"
              disabled={answer.isPending}
              title={whyNot([answer.isPending, "wait"])}
              className="inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-50"
            >
              {answer.isPending && <Loader className="size-4 animate-spin" />}
              {choice === "accept" ? t("confirmAcceptButton") : t("confirmDeclineButton")}
            </button>
          </div>
        </form>
      )}
      <p className="text-muted-foreground text-xs leading-relaxed">{t("notBinding", { business })}</p>
    </section>
  );
}

/** A term the business stated, as a row; none when it left it empty. */
function stated(label: string, value: string | null | undefined): [string, string][] {
  return value?.trim() ? [[label, value.trim()]] : [];
}
