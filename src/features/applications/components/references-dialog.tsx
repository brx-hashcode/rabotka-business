"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLock, IconPlus, IconUsersGroup, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { offersKey } from "#/lib/api/offer-controller";
import {
  askReferences,
  externalApplicationsKey,
  getReferences,
  referencesKey,
  type ReferencesKind,
  type BusinessReference,
  type BusinessReferences,
  type ReferenceSummary,
} from "#/lib/api/careers-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

const MAX = 3;
/** As the backend bounds them. */
const QUESTIONS_MAX = 6;
const QUESTION_MAX = 200;

/**
 * « Références » of an outside candidate: ask for 1 to 3, then read who the
 * candidate named and what each answered. The candidate never sees the
 * answers; they are shown here, not scored.
 */
export function ReferencesDialog({
  open,
  onOpenChange,
  applicationId,
  name,
  jobTitle,
  kind = "careers",
  offerId,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  name: string;
  jobTitle: string;
  /** A careers-page candidate (told by e-mail), or a Rabotka applicant (in the app and on WhatsApp). */
  kind?: ReferencesKind;
  /** A Rabotka applicant's offer: its list is refreshed once asked. */
  offerId?: string;
}>) {
  const t = useTranslations("offers.candidate.references");
  const card = useQuery({ queryKey: referencesKey(applicationId), queryFn: () => getReferences(applicationId, kind), enabled: open });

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
}: Readonly<{ applicationId: string; kind: ReferencesKind; offerId?: string; card: BusinessReferences; name: string; onClose: () => void }>) {
  const t = useTranslations("offers.candidate.references");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const [count, setCount] = useState(2);
  // Before the first ask: the offer language's defaults, reworded at will.
  const [questions, setQuestions] = useState<string[]>(() => card.request?.questions ?? card.defaultQuestions);
  const ask = useMutation({
    mutationFn: ({ n, questions }: { n: number; questions?: string[] }) => askReferences(applicationId, n, questions, kind),
    onSuccess: (next) => {
      queryClient.setQueryData(referencesKey(applicationId), next);
      // The card's chip: the careers-page list, or the offer's applicants.
      void queryClient.invalidateQueries({ queryKey: kind === "careers" ? externalApplicationsKey : [...offersKey, offerId] });
      toast.success(t("asked", { name }));
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: referencesKey(applicationId) });
      toast.error(friendlyError(err, t("failed")));
    },
  });
  const { request, references, blocked } = card;
  const named = references.filter((r) => r.status !== "CANCELLED");

  return (
    <>
      <div className="max-h-[70svh] space-y-4 overflow-y-auto px-6 pt-5 pb-2">
        {request ? (
          <p className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">
            {named.length === 0 ? t("noneYet", { name, count: request.count }) : t("progress", { named: named.length, asked: request.count, name })}
          </p>
        ) : blocked ? null : (
          <>
            <p className="text-muted-foreground text-sm leading-relaxed">{t(kind === "careers" ? "intro" : "introRabotka", { name })}</p>
            <div role="radiogroup" aria-label={t("howMany")} className="flex gap-2">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={count === n}
                  onClick={() => setCount(n)}
                  className={cn(
                    "h-11 flex-1 rounded-xl font-medium text-sm transition-colors",
                    count === n ? "bg-selected text-selected-foreground" : "bg-page text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t("count", { count: n })}
                </button>
              ))}
            </div>
            <QuestionsEditor name={name} questions={questions} onChange={setQuestions} />
          </>
        )}
        {blocked && <p className="rounded-2xl bg-chip-amber p-3.5 text-chip-amber-foreground text-sm leading-relaxed">{blocked}</p>}
        {request && <SentQuestions name={name} questions={request.questions} />}
        {named.map((r) => (
          <Referee key={r.id} reference={r} />
        ))}
        <p className="text-muted-foreground text-xs leading-relaxed">{t("private", { name })}</p>
      </div>
      <div className="flex gap-2 px-6 pt-3 pb-6">
        <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70">
          {t("close")}
        </button>
        {!blocked && !request && (
          <button
            type="button"
            onClick={() => ask.mutate({ n: count, questions: questions.map((q) => q.trim()).filter(Boolean) })}
            disabled={ask.isPending}
            title={whyNot([ask.isPending, "wait"])}
            className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
          >
            {ask.isPending ? t("asking") : t("ask")}
          </button>
        )}
        {!blocked && request && request.count < MAX && (
          <button
            type="button"
            onClick={() => ask.mutate({ n: request.count + 1 })}
            disabled={ask.isPending}
            title={whyNot([ask.isPending, "wait"])}
            className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
          >
            {ask.isPending ? t("asking") : t("askOneMore")}
          </button>
        )}
      </div>
    </>
  );
}

/**
 * The questions before the first ask: « Retravailleriez-vous avec… ? » always
 * comes first; the others are the recruiter's to reword, remove or add.
 */
function QuestionsEditor({ name, questions, onChange }: Readonly<{ name: string; questions: string[]; onChange: (next: string[]) => void }>) {
  const t = useTranslations("offers.candidate.references");
  const set = (i: number, value: string) => onChange(questions.map((q, j) => (j === i ? value : q)));
  return (
    <section className="space-y-2">
      <p className="font-medium text-sm">{t("questions.title")}</p>
      <div className="flex items-center gap-2 rounded-xl bg-page px-4 py-3 text-sm">
        <IconLock className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">{t("questions.rehire", { name })}</span>
        <span className="shrink-0 text-muted-foreground text-xs">{t("questions.always")}</span>
      </div>
      {questions.map((q, i) => (
        // Rows are edited in place and only removed, never reordered: the index is their key.
        <div key={i} className="flex items-center gap-2">
          <input
            value={q}
            onChange={(e) => set(i, e.target.value)}
            maxLength={QUESTION_MAX}
            aria-label={t("questions.label", { n: i + 1 })}
            placeholder={t("questions.placeholder")}
            className="h-11 min-w-0 flex-1 rounded-xl bg-page px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="button"
            onClick={() => onChange(questions.filter((_, j) => j !== i))}
            aria-label={t("questions.remove")}
            title={t("questions.remove")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-page hover:text-foreground"
          >
            <IconX className="size-4" />
          </button>
        </div>
      ))}
      {questions.length < QUESTIONS_MAX && (
        <button
          type="button"
          onClick={() => onChange([...questions, ""])}
          className="inline-flex items-center gap-1.5 font-medium text-sm underline-offset-4 hover:underline"
        >
          <IconPlus className="size-4" />
          {t("questions.add")}
        </button>
      )}
    </section>
  );
}

/** Once asked: what each referee is answering, for the team to read the answers against. */
function SentQuestions({ name, questions }: Readonly<{ name: string; questions: string[] }>) {
  const t = useTranslations("offers.candidate.references");
  return (
    <details className="group rounded-2xl bg-page p-3.5 text-sm">
      <summary className="cursor-pointer font-medium">{t("questions.sent", { count: questions.length + 1 })}</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
        <li>{t("questions.rehire", { name })}</li>
        {questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
    </details>
  );
}

const REHIRE_TONE = {
  YES: "bg-chip-green text-chip-green-foreground",
  MAYBE: "bg-chip-amber text-chip-amber-foreground",
  NO: "bg-destructive/10 text-destructive",
} as const;

function Referee({ reference: r }: Readonly<{ reference: BusinessReference }>) {
  const t = useTranslations("offers.candidate.references");
  const locale = useLocale() as Locale;
  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const state =
    r.status === "ANSWERED"
      ? t("state.ANSWERED", { date: day(r.answeredAt ?? r.expiresAt) })
      : r.status === "REQUESTED"
        ? t("state.REQUESTED", { date: day(r.expiresAt) })
        : t(`state.${r.status}`);
  const rows: [string, string | null][] = (r.answers ?? []).map((a) => [a.question, a.answer]);
  return (
    <section className="space-y-3 rounded-2xl bg-page p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{r.name}</p>
          <p className="truncate text-muted-foreground text-xs">
            {[r.relationship, r.company].filter(Boolean).join(" · ")} · {r.email}
          </p>
        </div>
        {r.rehire && (
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 font-medium text-xs", REHIRE_TONE[r.rehire])}>{t(`rehire.${r.rehire}`)}</span>
        )}
      </div>
      <p className="text-muted-foreground text-xs">{state}</p>
      {rows.some(([, v]) => v) && (
        <dl className="space-y-2 text-sm">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="space-y-0.5">
                <dt className="text-muted-foreground text-xs">{k}</dt>
                <dd className="whitespace-pre-wrap">{v}</dd>
              </div>
            ))}
        </dl>
      )}
    </section>
  );
}

/** The card's badge: how many referees answered out of those asked. */
export function ReferencesChip({ summary }: Readonly<{ summary: ReferenceSummary }>) {
  const t = useTranslations("offers.candidate.references");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[11px]",
        summary.no > 0 ? "bg-chip-amber text-chip-amber-foreground" : summary.answered > 0 ? "bg-chip-green text-chip-green-foreground" : "bg-card text-muted-foreground",
      )}
    >
      <IconUsersGroup className="size-3.5" />
      {t("chip", { answered: summary.answered, asked: summary.asked })}
    </span>
  );
}
