"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation } from "@tanstack/react-query";
import { IconCircleCheck, IconClockX, IconLock } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { BusinessLockup } from "#/components/business-lockup";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { answerReference, declineReference, type ReferenceRehire, type RefereeView } from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn, getInitials } from "#/lib/utils";

const REHIRE: ReferenceRehire[] = ["YES", "MAYBE", "NO"];
const TEXT_MAX = 1000;
const area = "w-full rounded-xl bg-page px-4 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * A referee's page, from the e-mail the candidate's naming sent: a few
 * questions about the candidate, or « Je ne peux pas répondre ». No account;
 * the answers go to the business only, never to the candidate.
 */
export function RefereePage({ token, initial }: Readonly<{ token: string; initial: RefereeView | null | undefined }>) {
  const t = useTranslations("careers.referee");
  const [view, setView] = useState(initial);

  return (
    <main className="min-h-svh bg-page px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-lg space-y-4">
        <div className="flex justify-center pb-2">
          <BusinessLockup compact />
        </div>
        {!view ? (
          <section className="space-y-2 rounded-3xl bg-card p-5 sm:p-8">
            <h1 className="font-semibold text-xl">{view === null ? t("invalidTitle") : t("eyebrow")}</h1>
            <p className="text-muted-foreground text-sm leading-relaxed">{view === null ? t("invalid") : t("unavailable")}</p>
          </section>
        ) : view.state === "OPEN" ? (
          <Form token={token} view={view} onDone={setView} />
        ) : (
          <section className="flex items-start gap-3 rounded-3xl bg-card p-5 sm:p-7">
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                view.state === "DONE" ? "bg-chip-green text-chip-green-foreground" : "bg-page text-muted-foreground",
              )}
            >
              {view.state === "DONE" ? <IconCircleCheck className="size-5" /> : <IconClockX className="size-5" />}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{view.state === "DONE" ? t("doneTitle") : t("closedTitle")}</p>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {view.state === "DONE" ? t("done", { business: view.business.name }) : t("closed")}
              </p>
            </div>
          </section>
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

function Form({ token, view, onDone }: Readonly<{ token: string; view: RefereeView; onDone: (next: RefereeView) => void }>) {
  const t = useTranslations("careers.referee");
  const whyNot = useWhyNot();
  const [rehire, setRehire] = useState<ReferenceRehire | null>(null);
  // One per question the recruiter worded, in order.
  const [answers, setAnswers] = useState<string[]>(() => view.questions.map(() => ""));
  const [declining, setDeclining] = useState(false);
  const send = useMutation({
    mutationFn: (choice: ReferenceRehire) =>
      answerReference(token, { rehire: choice, answers: answers.map((a) => a.trim()) }),
    onSuccess: onDone,
  });
  const decline = useMutation({ mutationFn: () => declineReference(token), onSuccess: onDone });
  const { candidateName: candidate, business } = view;
  const busy = send.isPending || decline.isPending;

  return (
    <section className="space-y-6 rounded-3xl bg-card p-5 sm:p-8">
      <div className="flex items-center gap-3">
        <Avatar className="size-11 shrink-0 rounded-xl">
          {business.logoUrl && <AvatarImage src={business.logoUrl} alt="" className="bg-card object-contain" />}
          <AvatarFallback className="rounded-xl bg-brand-lime font-semibold text-[#0f2414]">{getInitials(business.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-medium text-sm">{business.name}</p>
          <p className="text-muted-foreground text-xs">{t("eyebrow")}</p>
        </div>
      </div>
      <div className="space-y-2">
        <h1 className="font-semibold text-xl leading-tight">{t("title", { candidate })}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t("intro", { name: view.refereeName, candidate, business: business.name, job: view.jobTitle, relationship: view.relationship })}
        </p>
      </div>

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && rehire) send.mutate(rehire);
        }}
      >
        <fieldset className="space-y-2">
          <legend className="pb-2 font-medium text-sm">{t("rehire", { candidate })}</legend>
          <div role="radiogroup" className="flex gap-2">
            {REHIRE.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={rehire === r}
                onClick={() => setRehire(r)}
                className={cn(
                  "h-11 flex-1 rounded-xl font-medium text-sm transition-colors",
                  rehire === r ? "bg-selected text-selected-foreground" : "bg-page text-muted-foreground hover:text-foreground",
                )}
              >
                {t(`rehireChoice.${r}`)}
              </button>
            ))}
          </div>
        </fieldset>
        {view.questions.map((q, i) => (
          <Question key={q} label={q} value={answers[i] ?? ""} onChange={(v) => setAnswers((all) => all.map((a, j) => (j === i ? v : a)))} />
        ))}
        <p className="text-muted-foreground text-xs leading-relaxed">{t("shared", { business: business.name, candidate })}</p>

        {(send.isError || decline.isError) && (
          <p className="text-destructive text-sm">{friendlyError(send.error ?? decline.error, t("failed"))}</p>
        )}
        <button
          type="submit"
          disabled={busy || !rehire}
          title={whyNot([busy, "wait"], [!rehire, { say: t("rehireFirst") }])}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {send.isPending && <Loader className="size-4 animate-spin" />}
          {t("send")}
        </button>
      </form>

      {declining ? (
        <div className="space-y-3 rounded-2xl bg-page p-4">
          <p className="text-sm">{t("declineConfirm", { candidate, business: business.name })}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDeclining(false)} className="h-11 flex-1 rounded-full bg-card font-medium text-sm hover:bg-card/70">
              {t("back")}
            </button>
            <button
              type="button"
              onClick={() => decline.mutate()}
              disabled={busy}
              title={whyNot([busy, "wait"])}
              className="h-11 flex-1 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-40"
            >
              {t("declineYes")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setDeclining(true)} className="w-full text-center text-muted-foreground text-sm underline-offset-4 hover:underline">
          {t("decline")}
        </button>
      )}
    </section>
  );
}

function Question({ label, value, onChange }: Readonly<{ label: string; value: string; onChange: (v: string) => void }>) {
  return (
    <label className="block space-y-1.5">
      <span className="font-medium text-sm">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} maxLength={TEXT_MAX} className={area} />
    </label>
  );
}
