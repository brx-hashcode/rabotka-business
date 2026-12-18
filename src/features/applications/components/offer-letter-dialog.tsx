"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconDownload, IconFileCertificate, IconFileX, IconHourglass } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { currencyLabel } from "#/features/money/money";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import {
  cancelOfferLetter,
  externalApplicationsKey,
  getOfferLetter,
  offerLetterKey,
  sendOfferLetter,
  type BusinessOfferLetter,
  type OfferLetter,
  type OfferLetterStatus,
} from "#/lib/api/careers-controller";
import type { EmploymentType, PaymentFlow } from "#/lib/api/offer-controller";
import { downloadFile } from "#/lib/api/download";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

const TYPES: EmploymentType[] = ["CDI", "CDD", "STAGE", "MISSION", "CONSULTANT", "INTERIM", "APPRENTISSAGE", "VOLONTARIAT"];
const FLOWS: PaymentFlow[] = ["MONTHLY", "DAILY", "HOURLY", "YEARLY", "TASK"];
const field = "h-12 rounded-xl border-0 bg-page px-4 text-base shadow-none md:text-[15px]";

/**
 * « Proposition d'emploi » to an outside candidate: the latest one with its
 * answer, or the form to send one, prefilled from the offer. The candidate
 * accepts or declines it on their status page; accepting retains them.
 */
export function OfferLetterDialog({
  open,
  onOpenChange,
  applicationId,
  name,
  jobTitle,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void; applicationId: string; name: string; jobTitle: string }>) {
  const t = useTranslations("offers.candidate.offerLetter");
  const card = useQuery({ queryKey: offerLetterKey(applicationId), queryFn: () => getOfferLetter(applicationId), enabled: open });
  const current = card.data?.current ?? null;
  // A waiting or accepted one is shown; after a no, an expiry or a cancel, a new one can go.
  const showing = current && (current.status === "SENT" || current.status === "ACCEPTED");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-lg gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
        <div className="space-y-1 px-6 pt-6">
          <DialogTitle className="font-semibold text-xl">{t("title")}</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {name} · {jobTitle}
          </DialogDescription>
        </div>
        {card.isLoading || !card.data ? (
          <div className="flex justify-center px-6 py-12">
            {card.isError ? <p className="text-destructive text-sm">{t("loadFailed")}</p> : <Loader className="size-5 animate-spin text-muted-foreground" />}
          </div>
        ) : showing ? (
          <LetterSummary applicationId={applicationId} letter={current} name={name} onClose={() => onOpenChange(false)} />
        ) : (
          <LetterForm applicationId={applicationId} card={card.data} name={name} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Terms({ letter }: Readonly<{ letter: OfferLetter }>) {
  const t = useTranslations("offers.candidate.offerLetter");
  const tLabels = useTranslations("labels");
  const locale = useLocale() as Locale;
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
    <dl className="divide-y divide-page rounded-2xl bg-page/60 px-4 text-sm">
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
  );
}

function LetterSummary({ applicationId, letter, name, onClose }: Readonly<{ applicationId: string; letter: OfferLetter; name: string; onClose: () => void }>) {
  const t = useTranslations("offers.candidate.offerLetter");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const cancel = useMutation({
    mutationFn: () => cancelOfferLetter(applicationId),
    onSuccess: (next) => {
      queryClient.setQueryData(offerLetterKey(applicationId), next);
      void queryClient.invalidateQueries({ queryKey: externalApplicationsKey });
      toast.success(t("cancelled"));
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: offerLetterKey(applicationId) });
      toast.error(friendlyError(err, t("cancelFailed")));
    },
  });
  async function savePdf() {
    setSaving(true);
    try {
      await downloadFile(`/api/v1/business/me/external-applications/${encodeURIComponent(applicationId)}/offer-letter.pdf`, `proposition-${name}.pdf`);
    } catch (err) {
      toast.error(friendlyError(err, t("pdfFailed")));
    } finally {
      setSaving(false);
    }
  }
  const accepted = letter.status === "ACCEPTED";
  return (
    <>
      <div className="max-h-[70svh] space-y-4 overflow-y-auto px-6 pt-5 pb-2">
        <p
          className={cn(
            "rounded-2xl p-3.5 text-sm leading-relaxed",
            accepted ? "bg-chip-green text-chip-green-foreground" : "bg-chip-amber text-chip-amber-foreground",
          )}
        >
          {accepted ? t("acceptedOn", { name, date: day(letter.answeredAt ?? letter.sentAt) }) : t("waiting", { name, date: day(letter.expiresAt) })}
        </p>
        {letter.message && (
          <blockquote className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">
            <span className="block text-muted-foreground text-xs">{t("theirMessage", { name })}</span>
            {letter.message}
          </blockquote>
        )}
        <Terms letter={letter} />
      </div>
      <div className="flex gap-2 px-6 pt-3 pb-6">
        <button
          type="button"
          onClick={() => void savePdf()}
          disabled={saving}
          title={whyNot([saving, "wait"])}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-page font-medium hover:bg-page/70 disabled:opacity-50"
        >
          {saving ? <Loader className="size-4 animate-spin" /> : <IconDownload className="size-4" />}
          {t("pdf")}
        </button>
        {accepted ? (
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full bg-ink font-medium text-white hover:bg-ink/90">
            {t("close")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => cancel.mutate()}
            disabled={cancel.isPending}
            title={whyNot([cancel.isPending, "wait"])}
            className="h-12 flex-1 rounded-full bg-destructive/10 font-medium text-destructive hover:bg-destructive/15 disabled:opacity-50"
          >
            {cancel.isPending ? t("cancelling") : t("cancel")}
          </button>
        )}
      </div>
    </>
  );
}

function LetterForm({
  applicationId,
  card,
  name,
  onClose,
}: Readonly<{ applicationId: string; card: BusinessOfferLetter; name: string; onClose: () => void }>) {
  const t = useTranslations("offers.candidate.offerLetter");
  const tLabels = useTranslations("labels");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const { draft, current, blocked } = card;
  const [position, setPosition] = useState(draft.position);
  const [contractType, setContractType] = useState<EmploymentType>(draft.contractType);
  const [startDate, setStartDate] = useState("");
  const [amount, setAmount] = useState(draft.amount == null ? "" : String(draft.amount));
  const [paymentFlow, setPaymentFlow] = useState<PaymentFlow>(draft.paymentFlow ?? "MONTHLY");
  const [conditions, setConditions] = useState("");
  const [hours, setHours] = useState("");
  const [probation, setProbation] = useState("");
  const [paidLeave, setPaidLeave] = useState("");
  const [benefits, setBenefits] = useState("");
  const [days, setDays] = useState(String(draft.expiresInDays));

  const amountValue = amount.trim() === "" ? null : Number(amount.replace(/\s/g, "").replace(",", "."));
  const daysValue = Number(days);
  const amountOk = amountValue === null || (Number.isFinite(amountValue) && amountValue >= 0);
  const daysOk = Number.isInteger(daysValue) && daysValue >= 1 && daysValue <= 30;
  const complete = position.trim().length >= 2 && amountOk && daysOk;

  const send = useMutation({
    mutationFn: () =>
      sendOfferLetter(applicationId, {
        position: position.trim(),
        contractType,
        startDate: startDate || null,
        amount: amountValue,
        paymentFlow: amountValue === null ? null : paymentFlow,
        conditions: conditions.trim() || null,
        hours: hours.trim() || null,
        probation: probation.trim() || null,
        paidLeave: paidLeave.trim() || null,
        benefits: benefits.trim() || null,
        expiresInDays: daysValue,
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(offerLetterKey(applicationId), next);
      void queryClient.invalidateQueries({ queryKey: externalApplicationsKey });
      toast.success(t("sent", { name }));
      onClose();
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: offerLetterKey(applicationId) });
      toast.error(friendlyError(err, t("failed")));
    },
  });

  const previous =
    current && current.status !== "SENT" && current.status !== "ACCEPTED"
      ? t(`previous.${current.status}`, {
          name,
          date: new Date(current.answeredAt ?? current.expiresAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }),
        })
      : null;

  return (
    <>
      <div className="max-h-[70svh] space-y-4 overflow-y-auto px-6 pt-5 pb-2">
        {previous && <p className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">{previous}</p>}
        {current?.status === "DECLINED" && current.message && (
          <blockquote className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">
            <span className="block text-muted-foreground text-xs">{t("theirMessage", { name })}</span>
            {current.message}
          </blockquote>
        )}
        {blocked ? (
          <p className="rounded-2xl bg-chip-amber p-3.5 text-chip-amber-foreground text-sm leading-relaxed">{blocked}</p>
        ) : (
          <>
            <p className="text-muted-foreground text-sm leading-relaxed">{t("intro", { name })}</p>
            <label className="block space-y-1.5">
              <span className="font-medium text-sm">{t("position")}</span>
              <Input value={position} maxLength={200} onChange={(e) => setPosition(e.target.value)} className={field} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="font-medium text-sm">{t("contractType")}</span>
                <Select value={contractType} onValueChange={(v) => setContractType(v as EmploymentType)}>
                  <SelectTrigger className={cn(field, "w-full")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPES.map((x) => (
                      <SelectItem key={x} value={x}>
                        {tLabels(`employmentType.${x}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1.5">
                <span className="font-medium text-sm">{t("startDate")}</span>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={field} />
                <span className="block text-muted-foreground text-xs">{t("emptyToAgree")}</span>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="font-medium text-sm">{t("amount", { currency: currencyLabel(draft.currency, locale) })}</span>
                <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
                <span className="block text-muted-foreground text-xs">{amountOk ? t("emptyToAgree") : t("amountInvalid")}</span>
              </label>
              <label className="block space-y-1.5">
                <span className="font-medium text-sm">{t("paymentFlow")}</span>
                <Select value={paymentFlow} onValueChange={(v) => setPaymentFlow(v as PaymentFlow)}>
                  <SelectTrigger
                    className={cn(field, "w-full")}
                    disabled={amountValue === null}
                    title={whyNot([amountValue === null, { say: t("amountFirst") }])}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FLOWS.map((x) => (
                      <SelectItem key={x} value={x}>
                        {tLabels(`paymentFlow.${x}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <div className="space-y-3">
              <div>
                <p className="font-medium text-sm">{t("termsTitle")}</p>
                <p className="text-muted-foreground text-xs">{t("termsNote")}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm">{t("hours")}</span>
                  <Input value={hours} onChange={(e) => setHours(e.target.value)} maxLength={200} placeholder={t("hoursPlaceholder")} className={field} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm">{t("probation")}</span>
                  <Input value={probation} onChange={(e) => setProbation(e.target.value)} maxLength={200} placeholder={t("probationPlaceholder")} className={field} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm">{t("paidLeave")}</span>
                  <Input value={paidLeave} onChange={(e) => setPaidLeave(e.target.value)} maxLength={200} placeholder={t("paidLeavePlaceholder")} className={field} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm">{t("benefits")}</span>
                  <Input value={benefits} onChange={(e) => setBenefits(e.target.value)} maxLength={1000} placeholder={t("benefitsPlaceholder")} className={field} />
                </label>
              </div>
            </div>
            <label className="block space-y-1.5">
              <span className="font-medium text-sm">{t("conditions")}</span>
              <Textarea
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder={t("conditionsPlaceholder")}
                className="rounded-xl border-0 bg-page px-4 py-3 text-base shadow-none md:text-[15px]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-medium text-sm">{t("days")}</span>
              <Input type="number" min={1} max={30} value={days} onChange={(e) => setDays(e.target.value)} className={cn(field, "w-28")} />
              {!daysOk && <span className="block text-destructive text-xs">{t("daysInvalid")}</span>}
            </label>
            <p className="text-muted-foreground text-xs leading-relaxed">{t("notBinding")}</p>
          </>
        )}
      </div>
      <div className="flex gap-2 px-6 pt-3 pb-6">
        <button
          type="button"
          onClick={onClose}
          disabled={send.isPending}
          title={whyNot([send.isPending, "wait"])}
          className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70"
        >
          {t("close")}
        </button>
        {!blocked && (
          <button
            type="button"
            onClick={() => send.mutate()}
            disabled={send.isPending || !complete}
            title={whyNot([send.isPending, "wait"], [!complete, "complete"])}
            className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
          >
            {send.isPending ? t("sending") : t("send")}
          </button>
        )}
      </div>
    </>
  );
}

const CHIP = {
  SENT: { icon: IconHourglass, className: "bg-card text-muted-foreground" },
  ACCEPTED: { icon: IconFileCertificate, className: "bg-chip-green text-chip-green-foreground" },
  DECLINED: { icon: IconFileX, className: "bg-destructive/10 text-destructive" },
  EXPIRED: { icon: IconFileX, className: "bg-chip-amber text-chip-amber-foreground" },
} as const;

/** The card's badge: where the latest proposition stands. A cancelled one says nothing. */
export function OfferLetterChip({ status }: Readonly<{ status: OfferLetterStatus }>) {
  const t = useTranslations("offers.candidate.offerLetter.chip");
  if (status === "CANCELLED") return null;
  const { icon: Icon, className } = CHIP[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[11px]", className)}>
      <Icon className="size-3.5" />
      {t(status)}
    </span>
  );
}

/** A term the business stated, as a row; none when it left it empty. */
function stated(label: string, value: string | null | undefined): [string, string][] {
  return value?.trim() ? [[label, value.trim()]] : [];
}
