"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import {
  IconBrandWhatsapp,
  IconFileText,
  IconUpload,
  IconX,
  IconPaperclip,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { Bone } from "#/components/page-skeletons";
import { Checkbox } from "#/components/ui/checkbox";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { SOURCE_KEY } from "#/features/careers/candidate-source";
import { applyToOffer, getCareersOffer, type CareersQuestion } from "#/lib/api/careers-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";
import { appConfig } from "#/config";
import { CareersShell, OfferHeaderBar } from "./careers-shell";
import { OfferClosed } from "./offer-closed";
import { NoInputZoom } from "./no-input-zoom";
import { PhoneField, useApplyCountries } from "./phone-field";
import { applicantPhone } from "../applicant-phone";
import { LEGACY_SENT_PARAM, markSentHere, sentStatusUrl, tabStorage, wasSentHere } from "../sent-here";
import { clearDraft, readDraft, writeDraft } from "../apply-draft";
import { pastedShare, usePasted, type PasteHandlers } from "../pasted";
import { VoiceQuestionField } from "./voice-question-field";

const MAX_BYTES = 10 * 1024 * 1024;
/**
 * The CV and a « Fichier » answer: a document, or a photo of it (a paper CV
 * photographed with the phone is often all a candidate has).
 */
const ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp";
// `dark:bg-page`: the shared Input lightens itself in dark mode, which left
// these fields a different shade from the phone and the CV.
// The focus mark is drawn INSIDE the field: the shared Input's 3px ring grew
// outwards on focus, and the field looked as if it moved.
const focusMark = "transition-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60";
const field = `h-12 rounded-xl border-0 bg-page px-4 text-base shadow-none md:text-[15px] dark:bg-page ${focusMark}`;
/** Enough to catch a typo; the server checks it properly. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const label = "font-medium text-sm";

/** The tab's storage is only written by this page: nothing to listen to. */
const noChanges = () => () => {};

/** The form's own `?source=`, else what the offer page noted, else « direct ». */
function sentFrom(param: string | null): string {
  if (param && /^[a-z0-9-]{1,30}$/.test(param)) return param;
  try {
    return sessionStorage.getItem(SOURCE_KEY) ?? "direct";
  } catch {
    return "direct";
  }
}

/** Step 2: who they are, their CV, and the offer's own questions. No account. */
export function ApplyPage({
  slug,
  reference,
  initial,
}: Readonly<{ slug: string; reference: string; initial?: Awaited<ReturnType<typeof getCareersOffer>> }>) {
  const t = useTranslations("careers");
  const friendlyError = useFriendlyError();
  const whyNot = useWhyNot();
  const query = useQuery({
    queryKey: ["careers", slug, reference],
    queryFn: () => getCareersOffer(slug, reference),
    // Read on the server already (the page's language needs it): the form
    // shows at once instead of after a skeleton and a second call.
    initialData: initial,
    retry: false,
  });
  const page = query.data;
  const [details, setDetails] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [cv, setCv] = useState<File | null>(null);
  const [cvError, setCvError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // « Fichier » and « Réponse vocale » questions: the file picked or recorded for each (its name stands in `answers`).
  const [files, setFiles] = useState<Record<string, File>>({});
  // « Rédaction à vérifier », when on: which answers are pasted.
  const pasted = usePasted();
  const aiSignals = page?.offer.aiSignals === true;
  const [consent, setConsent] = useState(false);
  // Optional, unticked: kept for other posts only if they say so.
  const [keep, setKeep] = useState(false);
  const [trap, setTrap] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sourceParam = useSearchParams().get("source");
  // How much of the application has gone up (0 to 1), while it is sent.
  const [progress, setProgress] = useState(0);

  const questions = page?.offer.questions ?? [];
  const missing = questions.some((q) => q.required && !answers[q.id]?.trim());
  // The number's country: the one picked, else the offer's when offered, else Congo.
  const offered = useApplyCountries();
  const [pickedCountry, setPickedCountry] = useState<string | null>(null);

  // What was typed before the page was left (apply-draft.ts): put back on the
  // first render after hydration (the server has no tab storage), then kept
  // as it changes. Files are picked again.
  const onClient = useSyncExternalStore(noChanges, () => true, () => false);
  const draftKey = `${slug}:${reference}`;
  const [restoredFor, setRestoredFor] = useState<string | null>(null);
  const restored = restoredFor === draftKey;
  if (onClient && !restored) {
    setRestoredFor(draftKey);
    const draft = readDraft(tabStorage(), slug, reference);
    if (draft) {
      setDetails(draft.details);
      setPickedCountry(draft.country);
      setAnswers((prev) => ({ ...draft.answers, ...prev }));
      setConsent(draft.consent);
      setKeep(draft.keep);
    }
  }
  const typedAnswers = Object.fromEntries(
    Object.entries(answers).filter(([id]) => {
      const kind = page?.offer.questions.find((q) => q.id === id)?.kind;
      return kind !== "FILE" && kind !== "VOICE";
    }),
  );
  const draftJson = JSON.stringify({ details, country: pickedCountry, answers: typedAnswers, consent, keep });
  useEffect(() => {
    if (!restored) return;
    writeDraft(tabStorage(), slug, reference, JSON.parse(draftJson));
  }, [restored, draftJson, slug, reference]);
  const offerCountry = page?.offer.countryCode?.toUpperCase();
  const phoneCountry = pickedCountry ?? (offerCountry && offered.includes(offerCountry) ? offerCountry : "CG");
  const phone = applicantPhone(phoneCountry, details.phone, offered);
  // Shown once they have pressed « Envoyer »: in French, under each field,
  // rather than the browser's own bubble (in the browser's language).
  const [tried, setTried] = useState(false);
  const [dragging, setDragging] = useState(false);
  const required = t("apply.required");
  const errors = {
    lastName: details.lastName.trim() ? "" : required,
    firstName: details.firstName.trim() ? "" : required,
    // A phone or an e-mail: either one, each checked when filled in.
    email: !details.email.trim() || EMAIL.test(details.email.trim()) ? "" : t("apply.emailInvalid"),
    contact: details.email.trim() || details.phone.trim() ? "" : t("apply.contactMissing"),
    cv: cv ? "" : t("apply.cvMissing"),
    consent: consent ? "" : t("apply.consentMissing"),
  };
  const answerError = (q: CareersQuestion) => (q.required && !answers[q.id]?.trim() ? t("apply.answerMissing") : "");
  const phoneOk = !details.phone.trim() || !!phone;
  const ready = !!cv && consent && !missing && phoneOk && Object.values(errors).every((e) => !e);
  const shown = (error: string) => (tried ? error : "");

  // « Candidature envoyée » for this tab only (sent-here.ts): a refresh or
  // « back » shows it again, a link passed on never does.
  const sent = useSyncExternalStore(
    noChanges,
    () => wasSentHere(tabStorage(), slug, reference),
    () => false,
  );
  const storedStatusUrl = useSyncExternalStore(
    noChanges,
    () => sentStatusUrl(tabStorage(), slug, reference),
    () => null,
  );
  const [legacySent, setLegacySent] = useQueryState(LEGACY_SENT_PARAM);
  // An old link copied after applying: the form, never a confirmation nobody earned.
  useEffect(() => {
    if (legacySent !== null) void setLegacySent(null, { history: "replace" });
  }, [legacySent, setLegacySent]);
  const send = useMutation({
    mutationFn: () =>
      applyToOffer(
        slug,
        reference,
        {
          ...details,
          phone: phone ?? details.phone.trim(),
          cv: cv as File,
          website: trap,
          source: sentFrom(sourceParam),
          poolConsent: keep,
          ...withFiles(questions, answers, files, aiSignals ? pasted.counts : undefined),
        },
        setProgress,
      ),
    onMutate: () => setProgress(0),
    // Remembered in this tab, so a refresh or « back » shows the confirmation
    // again rather than an empty form that invites a second application.
    // (send.isSuccess shows it at once.) The draft is done with.
    onSuccess: (result) => {
      // Without an e-mail, no confirmation comes: their status page is kept
      // with the « sent » mark, so a refresh still shows it.
      markSentHere(tabStorage(), slug, reference, details.email.trim() ? null : result.statusUrl);
      clearDraft(tabStorage(), slug, reference);
    },
  });

  // Their status page, when they gave no e-mail (none will come).
  const statusLink = send.isSuccess ? (details.email.trim() ? null : (send.data?.statusUrl ?? null)) : storedStatusUrl;

  function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setCvError(t("apply.tooBig"));
      return;
    }
    setCvError("");
    setCv(file);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ready) {
      send.mutate();
      return;
    }
    setTried(true);
    // To the first thing missing, once the errors are on screen.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>("[data-invalid='true']");
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
    });
  }

  return (
    <CareersShell>
      <NoInputZoom />
      {!query.isLoading && !page ? (
        <OfferClosed slug={slug} />
      ) : (
        <section className="space-y-7 rounded-3xl bg-card p-5 sm:p-10">
          {query.isLoading || !page ? (
            <div className="space-y-4">
              <Bone className="h-6 w-2/3" />
              <Bone className="h-48 w-full rounded-2xl" />
            </div>
          ) : send.isSuccess || sent ? (
            // Flat, full width: on a phone, boxes inside the card squeezed the text.
            <div className="space-y-8">
              <div className="space-y-3">
                <h1 className="font-semibold text-2xl tracking-tight">{t("apply.sent.title")}</h1>
                <p className="text-[15px] text-foreground/80 leading-relaxed">
                  {statusLink
                    ? t("apply.sent.bodyNoEmail", { company: page.company.name })
                    : t("apply.sent.body", { company: page.company.name })}
                </p>
                {statusLink && <StatusLink url={statusLink} />}
              </div>
              <JoinRabotka />
              <Link href={`/careers/${slug}`} className="inline-block font-medium text-sm underline underline-offset-2">
                {t("apply.sent.seeOthers", { company: page.company.name })}
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-6">
              {/* As on the offer: back, and who recruits, on one line; the heading below. */}
              <OfferHeaderBar href={`/careers/${slug}/${reference}`} backLabel={t("apply.back")} company={page.company} />
              <div className="space-y-1">
                <h1 className="font-semibold text-2xl leading-tight tracking-tight sm:text-3xl">{t("apply.title")}</h1>
                <p className="text-muted-foreground">{page.offer.title}</p>
              </div>

              <div className="grid gap-4">
                {/* Nom first, as people here write their name (and as the CV and the ID do). */}
                <TextField title={t("apply.lastName")} placeholder={t("apply.lastNamePlaceholder")} autoComplete="family-name" value={details.lastName} error={shown(errors.lastName)} onChange={(v) => setDetails({ ...details, lastName: v })} />
                <TextField title={t("apply.firstName")} placeholder={t("apply.firstNamePlaceholder")} autoComplete="given-name" value={details.firstName} error={shown(errors.firstName)} onChange={(v) => setDetails({ ...details, firstName: v })} />
                <TextField title={t("apply.email")} placeholder={t("apply.emailPlaceholder")} type="email" autoComplete="email" value={details.email} error={shown(errors.email)} onChange={(v) => setDetails({ ...details, email: v })} />
                <PhoneField
                  country={phoneCountry}
                  onCountryChange={setPickedCountry}
                  value={details.phone}
                  onChange={(v) => setDetails({ ...details, phone: v })}
                  offered={offered}
                  showErrors={tried}
                  optional
                />
                {shown(errors.contact) ? (
                  <p className="-mt-2 text-destructive text-sm" data-invalid="true">
                    {errors.contact}
                  </p>
                ) : (
                  <p className="-mt-2 text-muted-foreground text-sm">{t("apply.contactHint")}</p>
                )}
              </div>

              <div className="space-y-1.5" data-invalid={!!shown(errors.cv) || undefined}>
                <p className={label}>{t("apply.cv")}</p>
                <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
                {cv ? (
                  <PickedFile
                    name={cv.name}
                    icon={<IconFileText className="size-5" />}
                    iconClassName="bg-brand-lime text-[#0f2414]"
                    removeLabel={t("apply.removeCv")}
                    onRemove={() => {
                      setCv(null);
                      if (input.current) input.current.value = "";
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    // A file dropped from the desktop, as well as picked.
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      pick(e.dataTransfer.files?.[0]);
                    }}
                    className={cn(
                      "flex w-full flex-col items-center gap-1.5 rounded-xl bg-page px-4 py-7 text-center transition-colors hover:bg-page/70",
                      dragging && "bg-brand-lime/20 ring-2 ring-brand-lime",
                      shown(errors.cv) && "ring-2 ring-destructive/60 ring-inset",
                    )}
                  >
                    <IconUpload className="size-6" />
                    <span className="font-medium">{dragging ? t("apply.dropCv") : t("apply.addCv")}</span>
                    <span className="text-foreground/60 text-xs">{t("apply.cvHint")}</span>
                  </button>
                )}
                {(cvError || shown(errors.cv)) && <p className="text-destructive text-sm">{cvError || shown(errors.cv)}</p>}
              </div>

              {aiSignals && (
                <p className="rounded-xl bg-page px-4 py-3 text-foreground/80 text-sm leading-relaxed">
                  {t("apply.ownWords", { company: page.company.name })}
                </p>
              )}

              {questions.map((q) => {
                // A recording ends after the candidate may have typed elsewhere: from the latest state.
                const attach = (file: File | null) => {
                  setFiles((prev) => {
                    const next = { ...prev };
                    if (file) next[q.id] = file;
                    else delete next[q.id];
                    return next;
                  });
                  setAnswers((prev) => ({ ...prev, [q.id]: file?.name ?? "" }));
                };
                const error = shown(answerError(q));
                const fieldFor =
                  q.kind === "FILE" ? (
                    <FileQuestionField question={q} file={files[q.id] ?? null} onChange={attach} />
                  ) : q.kind === "VOICE" ? (
                    <VoiceQuestionField question={q} file={files[q.id] ?? null} onChange={attach} />
                  ) : (
                    <QuestionField
                      question={q}
                      value={answers[q.id] ?? ""}
                      onChange={(v) => {
                        setAnswers({ ...answers, [q.id]: v });
                        pasted.changed(q.id, v);
                      }}
                      pasteHandlers={pasted.handlers(q.id)}
                    />
                  );
                return (
                  <div key={q.id} className="space-y-1.5" data-invalid={!!error || undefined}>
                    {fieldFor}
                    {error && <p className="text-destructive text-sm">{error}</p>}
                  </div>
                );
              })}

              {/* Out of sight and of tab order: only a bot fills it. Its name means
                  nothing to autofill or a password manager: named « website », a
                  browser could fill it from the person's contact card, and their
                  application would be dropped as a bot's. */}
              <input
                type="text"
                name="rbk_hp_3"
                tabIndex={-1}
                autoComplete="off"
                data-1p-ignore
                data-lpignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-hidden
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
                className="absolute -left-[9999px] size-px opacity-0"
              />

              <div className="space-y-1.5" data-invalid={!!shown(errors.consent) || undefined}>
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox
                    checked={consent}
                    onCheckedChange={(c) => setConsent(c === true)}
                    aria-invalid={!!shown(errors.consent) || undefined}
                    className="mt-0.5"
                  />
                  <span>
                    {t("apply.consent", { company: page.company.name })}{" "}
                    <a href="https://www.rabotka.work/privacy" target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      {t("apply.privacy")}
                    </a>
                  </span>
                </label>
                {shown(errors.consent) && <p className="pl-7 text-destructive text-sm">{errors.consent}</p>}
              </div>

              <label className="flex items-start gap-3 text-sm">
                <Checkbox checked={keep} onCheckedChange={(c) => setKeep(c === true)} className="mt-0.5" />
                <span>
                  {t("apply.keep", { company: page.company.name })}{" "}
                  <span className="text-muted-foreground">{t("apply.keepHint")}</span>
                </span>
              </label>

              {send.isError && (
                <p className="text-destructive text-sm">{friendlyError(send.error, t("apply.failed"))}</p>
              )}

              <button
                type="submit"
                // Never greyed out for something missing: pressing it says what.
                disabled={send.isPending}
                title={whyNot([send.isPending, "wait"])}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-[17px] text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {send.isPending && <Loader className="size-5 animate-spin" />}
                {send.isPending && progress > 0 && progress < 1
                  ? t("apply.sending", { percent: Math.round(progress * 100) })
                  : t("apply.submit")}
              </button>
              {send.isPending && (
                <div
                  role="progressbar"
                  aria-label={t("apply.submit")}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  className="-mt-3 h-1 overflow-hidden rounded-full bg-page"
                >
                  <div className="h-full rounded-full bg-brand-lime transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
              )}
            </form>
          )}
        </section>
      )}
    </CareersShell>
  );
}

function TextField({
  title,
  value,
  onChange,
  type = "text",
  autoComplete,
  placeholder,
  error,
}: Readonly<{ title: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; placeholder?: string; error?: string }>) {
  return (
    <label className="block space-y-1.5" data-invalid={!!error || undefined}>
      <span className={label}>{title}</span>
      <Input
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        aria-invalid={!!error || undefined}
        className={cn(field, "placeholder:text-muted-foreground/60", error && "ring-2 ring-destructive/60 ring-inset")}
      />
      {error && <span className="block text-destructive text-sm">{error}</span>}
    </label>
  );
}

/**
 * The status page, for someone who gave no e-mail: nothing will be sent to
 * them, so the link is the only way back to their application.
 */
function StatusLink({ url }: Readonly<{ url: string }>) {
  const t = useTranslations("careers.apply.sent");
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <a href={url} className="inline-flex h-10 items-center rounded-full bg-ink px-5 font-medium text-sm text-white">
        {t("follow")}
      </a>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(url).then(() => setCopied(true), () => undefined);
        }}
        className="inline-flex h-10 items-center rounded-full bg-page px-5 font-medium text-sm"
      >
        {copied ? t("copied") : t("copy")}
      </button>
    </div>
  );
}

/** A file chosen for the form: its name, and the way to take it out. */
function PickedFile({
  name,
  icon,
  iconClassName,
  removeLabel,
  onRemove,
}: Readonly<{ name: string; icon: ReactNode; iconClassName: string; removeLabel: string; onRemove: () => void }>) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-page p-3">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", iconClassName)}>{icon}</span>
      <span className="min-w-0 flex-1 truncate font-medium text-sm">{name}</span>
      <button type="button" aria-label={removeLabel} onClick={onRemove} className="rounded-lg p-2 hover:bg-card">
        <IconX className="size-4" />
      </button>
    </div>
  );
}

/**
 * The answers as the server takes them: a « Fichier » or « Réponse vocale »
 * answer is `file:<i>`, its file the i-th of `answerFiles`, sent in the same request.
 */
function withFiles(
  questions: CareersQuestion[],
  answers: Record<string, string>,
  files: Record<string, File>,
  pasted?: Record<string, number>,
) {
  const answerFiles: File[] = [];
  const list = questions.flatMap((q) => {
    if (q.kind === "FILE" || q.kind === "VOICE") {
      const file = files[q.id];
      if (!file) return [];
      answerFiles.push(file);
      return [{ questionId: q.id, value: `file:${answerFiles.length - 1}` }];
    }
    const value = answers[q.id]?.trim();
    if (!value) return [];
    const typing = pasted && (q.kind === "SHORT_TEXT" || q.kind === "LONG_TEXT") ? { pasted: pastedShare(pasted[q.id] ?? 0, value) } : undefined;
    return [{ questionId: q.id, value, ...(typing && { typing }) }];
  });
  return { answers: list, answerFiles };
}

/** A question answered with a document: picked here, sent with the application. */
function FileQuestionField({
  question: q,
  file,
  onChange,
}: Readonly<{ question: CareersQuestion; file: File | null; onChange: (file: File | null) => void }>) {
  const t = useTranslations("careers.apply");
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <div className="space-y-1.5">
      <p className={label}>
        {q.label}
        {q.required && <span className="text-destructive"> *</span>}
      </p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (!picked) return;
          if (picked.size > MAX_BYTES) {
            setError(t("tooBig"));
            return;
          }
          setError("");
          onChange(picked);
        }}
      />
      {file ? (
        <PickedFile
          name={file.name}
          icon={<IconPaperclip className="size-5" />}
          iconClassName="bg-card"
          removeLabel={t("removeFile")}
          onRemove={() => onChange(null)}
        />
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl bg-page px-4 py-3.5 text-left transition-colors hover:bg-page/70"
        >
          <IconUpload className="size-5 shrink-0" />
          <span className="min-w-0">
            <span className="block font-medium text-sm">{t("attach")}</span>
            <span className="block text-foreground/60 text-xs">{t("attachHint")}</span>
          </span>
        </button>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}

function QuestionField({
  question: q,
  value,
  onChange,
  pasteHandlers,
}: Readonly<{ question: CareersQuestion; value: string; onChange: (v: string) => void; pasteHandlers: PasteHandlers }>) {
  const t = useTranslations("careers.apply");
  const locale = useLocale() as Locale;
  const title = (
    <p className={label}>
      {q.label}
      {q.required && <span className="text-destructive"> *</span>}
    </p>
  );
  if (q.kind === "YES_NO") {
    return (
      <div className="space-y-1.5">
        {title}
        <div className="flex gap-2">
          {[
            { value: "yes", text: t("yes") },
            { value: "no", text: t("no") },
          ].map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
              className={cn(
                "h-11 flex-1 rounded-full font-medium text-sm transition-colors sm:flex-none sm:px-8",
                value === o.value ? "bg-ink text-white" : "bg-page hover:bg-page/70",
              )}
            >
              {o.text}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (q.kind === "CHOICE") {
    return (
      <div className="space-y-1.5">
        {title}
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className={cn(field, "w-full")}>
            <SelectValue placeholder={t("choose")} />
          </SelectTrigger>
          <SelectContent>
            {q.options.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }
  if (q.kind === "LONG_TEXT") {
    return (
      <div className="space-y-1.5">
        {title}
        <Textarea
          {...pasteHandlers}
          value={value}
          maxLength={3000}
          rows={7}
          onChange={(e) => onChange(e.target.value)}
          aria-label={q.label}
          className={cn("min-h-40 rounded-2xl border-0 bg-page px-4 py-3 text-base shadow-none md:text-[15px] dark:bg-page", focusMark)}
        />
        <p className="text-right text-muted-foreground text-xs tabular-nums">{t("charCount", { count: value.length, max: (3000).toLocaleString(INTL_LOCALE[locale]) })}</p>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      {title}
      <Input
        {...pasteHandlers}
        value={value}
        type={q.kind === "NUMBER" ? "number" : q.kind === "DATE" ? "date" : "text"}
        inputMode={q.kind === "NUMBER" ? "decimal" : undefined}
        min={q.kind === "NUMBER" ? 0 : undefined}
        maxLength={300}
        onChange={(e) => onChange(e.target.value)}
        aria-label={q.label}
        className={field}
      />
    </div>
  );
}

/**
 * After applying: the moment to keep the candidate. A Rabotka account (made
 * on WhatsApp, where candidates are) and a validated profile bring the next
 * matching offers to their phone, and let recruiters find them.
 */
function JoinRabotka() {
  const t = useTranslations("careers.apply.join");
  const steps = [t("step1"), t("step2"), t("step3")];
  return (
    <section className="space-y-4">
      <h2 className="font-semibold text-lg">{t("title")}</h2>
      <p className="text-[15px] text-foreground/80 leading-relaxed">
        {t("body")}
      </p>
      <ol className="space-y-2.5">
        {steps.map((text, i) => (
          <li key={text} className="flex items-start gap-3 text-[15px] leading-relaxed">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-lime font-semibold text-[#0f2414] text-xs tabular-nums">
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <a
        href={appConfig.workerSignupUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#25d366] px-6 font-medium text-[#0b3d20] hover:bg-[#1ebe5b] sm:w-auto"
      >
        <IconBrandWhatsapp className="size-5 shrink-0" />
        {t("cta")}
      </a>
      <p className="text-muted-foreground text-xs">{t("note")}</p>
    </section>
  );
}
