"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconArrowUp, IconCheck, IconCircleCheck, IconCopy, IconHash, IconListCheck, IconPlus, IconTrash, IconBulb, IconChevronDown, IconClock, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { ActionDialog } from "#/components/action-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "#/components/ui/sheet";
import {
  deleteOfferTest,
  getOfferTest,
  offerTestKey,
  saveOfferTest,
  suggestTestQuestions,
  type OfferTestCard as OfferTestCardData,
  type TestQuestion,
  type TestQuestionKind,
} from "#/lib/api/practical-test-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

import {
  askedCount,
  blankDraft,
  draftProblem,
  fromDraft,
  isBlankDraft,
  rightAnswerText,
  SUGGEST_INSTRUCTIONS_MAX,
  suggestionPlan,
  TEST_LABEL_MAX,
  TEST_OPTION_MAX,
  TEST_OPTIONS_MAX,
  TEST_POINTS_MAX,
  TEST_QUESTIONS_MAX,
  TEST_TIME_LIMITS,
  toDraft,
  totalPoints,
  withoutOption,
  withSuggestions,
  withTestKind,
  type TestDraft,
} from "../offer-test";

const KINDS: { kind: TestQuestionKind; icon: typeof IconCheck }[] = [
  { kind: "CHOICE", icon: IconListCheck },
  { kind: "YES_NO", icon: IconCircleCheck },
  { kind: "NUMBER", icon: IconHash },
];
const FIELD = "h-11 w-full min-w-0 rounded-xl bg-page px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The test as saved: its size, its time, each question with its right answer. */
function TestSummary({ test }: Readonly<{ test: SavedTest }>) {
  const t = useTranslations("offers.test");
  const tc = useTranslations("offers.candidate");
  const locale = useLocale() as Locale;
  const number = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 6 }).format;
  return (
    <>
      <p className="text-muted-foreground text-sm">
        {t("summary", { count: test.questions.length, points: test.questions.reduce((s, q) => s + q.points, 0) })} ·{" "}
        {test.timeLimitMinutes ? t("minutes", { minutes: test.timeLimitMinutes }) : t("noLimit")}
      </p>
      <ol className="space-y-2">
        {test.questions.map((q, i) => (
          <li key={q.label} className="space-y-0.5 rounded-2xl bg-page p-3 text-sm">
            <p className="font-medium">
              {i + 1}. {q.label}
            </p>
            {q.kind === "CHOICE" && <p className="text-muted-foreground text-xs">{q.options.join(" · ")}</p>}
            <p className="text-muted-foreground text-xs">
              {t("rightIs", {
                answer: rightAnswerText(q, tc("yes"), tc("no"), (min, max) => t("between", { min, max }), number),
                points: q.points,
              })}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * The offer's test in a side sheet, from the offer's « ⋯ » menu:
 * read it, and for those who hire, edit, write (the AI first) or delete it.
 */
export function OfferTestSheet({
  open,
  onOpenChange,
  offerId,
  jobTitle,
  canEdit,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void; offerId: string; jobTitle: string; canEdit: boolean }>) {
  const t = useTranslations("offers.test");
  const card = useQuery({ queryKey: offerTestKey(offerId), queryFn: () => getOfferTest(offerId), enabled: open });
  const [editing, setEditing] = useState(false);
  const test = card.data?.test ?? null;
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setEditing(false);
  };

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 border-0 bg-card p-0 sm:max-w-2xl">
        <div className="space-y-1 px-6 pt-6 pb-4">
          <SheetTitle className="font-semibold text-xl">{t("title")}</SheetTitle>
          <SheetDescription className="text-muted-foreground text-sm">{jobTitle}</SheetDescription>
        </div>
        {!card.data ? (
          <div className="flex flex-1 justify-center px-6 py-12">
            {card.isError ? <p className="text-destructive text-sm">{t("loadFailed")}</p> : <Loader className="size-5 animate-spin text-muted-foreground" />}
          </div>
        ) : editing && canEdit ? (
          <TestEditForm offerId={offerId} card={card.data} onDone={() => setEditing(false)} />
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
              {test ? <TestSummary test={test} /> : <p className="text-muted-foreground text-sm leading-relaxed">{t("empty")}</p>}
              <p className="text-muted-foreground text-xs leading-relaxed">{t("sheetHint")}</p>
            </div>
            <div className="flex gap-2 px-6 pt-3 pb-6">
              <button type="button" onClick={() => close(false)} className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70">
                {t("close")}
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90"
                >
                  {test ? t("edit") : t("create")}
                </button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Editing the offer's test: the AI writes a first one when there is none. */
function TestEditForm({ offerId, card, onDone }: Readonly<{ offerId: string; card: OfferTestCardData; onDone: () => void }>) {
  const t = useTranslations("offers.test");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const form = useTestForm(card.test, { empty: true });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const done = (next: OfferTestCardData, message: string) => {
    queryClient.setQueryData(offerTestKey(offerId), next);
    // Cards ask « Envoyer le test » again once there is one.
    void queryClient.invalidateQueries({ queryKey: ["application-test"] });
    toast.success(message);
    onDone();
  };
  const save = useMutation({
    mutationFn: () => saveOfferTest(offerId, form.value()),
    onSuccess: (next) => done(next, t("saved")),
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });
  const remove = useMutation({
    mutationFn: () => deleteOfferTest(offerId),
    onSuccess: (next) => done(next, t("deleted")),
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });

  const problem = useTestProblem(form.drafts);
  const busy = save.isPending || remove.isPending;

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-4">
        <TestQuestionsEditor offerId={offerId} form={form} others={card.others} suggestNow={!card.test} />
        {card.test && <p className="text-muted-foreground text-xs leading-relaxed">{t("sentStay")}</p>}
      </div>
      <div className="flex flex-wrap gap-2 px-6 pt-3 pb-6">
        {card.test && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            disabled={busy}
            aria-label={t("delete")}
            title={t("delete")}
            className="flex size-12 items-center justify-center rounded-full bg-page text-destructive hover:bg-page/70 disabled:opacity-40"
          >
            <IconTrash className="size-5" />
          </button>
        )}
        <button type="button" onClick={onDone} className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70">
          {t("cancel")}
        </button>
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={busy || problem !== null}
          title={whyNot([busy, "wait"], [problem !== null, { say: problem ?? "" }])}
          className="h-12 flex-[2] rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {save.isPending ? t("saving") : t("save")}
        </button>
        {problem && form.drafts.length > 0 && <p className="w-full text-muted-foreground text-xs">{problem}</p>}
      </div>
      <ActionDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        tone="warning"
        title={t("deleteTitle")}
        description={t("deleteText")}
        confirmLabel={t("delete")}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}

type SavedTest = { questions: TestQuestion[]; timeLimitMinutes: number | null };

/**
 * The questions being written, and the time limit. Starts from `test`, or
 * empty when `empty` (the AI fills it), else from one blank question.
 */
export function useTestForm(test: SavedTest | null | undefined, { empty = false } = {}) {
  const [drafts, setDrafts] = useState<TestDraft[]>(() => test?.questions.map(toDraft) ?? (empty ? [] : [blankDraft()]));
  const [limit, setLimit] = useState<number | null>(test?.timeLimitMinutes ?? 20);
  const value = (): SavedTest => ({ questions: drafts.map(fromDraft), timeLimitMinutes: limit });
  return { drafts, setDrafts, limit, setLimit, value };
}

export type TestForm = ReturnType<typeof useTestForm>;

/** What stops the test from being saved, in words; null: nothing. */
export function useTestProblem(drafts: TestDraft[]): string | null {
  const t = useTranslations("offers.test");
  if (drafts.length === 0) return t("problem.none");
  const at = drafts.findIndex((d) => draftProblem(d) !== null);
  return at >= 0 ? t(`problem.${draftProblem(drafts[at])!}`, { n: at + 1 }) : null;
}

/**
 * The test's questions to write or edit: « Suggérer des questions », copy
 * from another offer, the time limit, then each question. `suggestNow`:
 * ask the AI as soon as it shows (an offer with no test yet).
 */
export function TestQuestionsEditor({
  offerId,
  form,
  others = [],
  suggestNow = false,
}: Readonly<{ offerId: string; form: TestForm; others?: OfferTestCardData["others"]; suggestNow?: boolean }>) {
  const t = useTranslations("offers.test");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const { drafts, setDrafts, limit, setLimit } = form;
  const [copyFrom, setCopyFrom] = useState("");
  const [instructions, setInstructions] = useState("");
  const instructionsId = useId();
  const plan = suggestionPlan(drafts, instructions);
  // Asked for more than fits: said under the field rather than silently cut.
  const capped = (askedCount(instructions) ?? 0) > plan.count && plan.count > 0;

  // New questions in place of those not written or changed here; the AI is
  // told every current one, so the new ones are different.
  const suggest = useMutation({
    mutationFn: () =>
      suggestTestQuestions(offerId, drafts.map((d) => d.label.trim()).filter(Boolean), {
        instructions,
        count: plan.count,
      }),
    onSuccess: ({ questions }) => {
      const next = withSuggestions(drafts, questions);
      setDrafts(next);
      toast.success(t("suggested", { count: next.length - suggestionPlan(drafts).kept.length }));
    },
    onError: (err) => {
      // Nothing to edit yet: start from a blank question.
      setDrafts((all) => (all.length === 0 ? [blankDraft()] : all));
      toast.error(friendlyError(err, t("suggestFailed")));
    },
  });
  const asked = useRef(false);
  useEffect(() => {
    if (!suggestNow || asked.current) return;
    asked.current = true;
    suggest.mutate();
  }, [suggestNow, suggest]);

  // Changed here: « Suggérer d'autres questions » will keep it.
  const set = (i: number, next: TestDraft) => setDrafts((all) => all.map((d, j) => (j === i ? { ...next, edited: true } : d)));

  return (
    <>
      {/* The test at a glance, and where more questions come from. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {t("summary", { count: drafts.filter((d) => !isBlankDraft(d)).length, points: totalPoints(drafts) })}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => suggest.mutate()}
            disabled={suggest.isPending || plan.count === 0}
            title={whyNot([suggest.isPending, "wait"], [plan.count === 0, { say: t("full", { max: TEST_QUESTIONS_MAX }) }])}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-4 font-medium text-sm hover:bg-page/70 disabled:opacity-40"
          >
            {suggest.isPending ? <Loader className="size-4 animate-spin" /> : <IconBulb className="size-4" />}
            {suggest.isPending ? t("suggesting") : drafts.length > 0 ? t("suggestMore") : t("suggest")}
          </button>
          {others.length > 0 && (
            <label className="inline-flex h-10 items-center gap-2 rounded-full bg-page pr-3 pl-4 text-sm hover:bg-page/70">
              <IconCopy className="size-4 shrink-0" />
              <span className="sr-only">{t("copy")}</span>
              <select
                value={copyFrom}
                aria-label={t("copy")}
                onChange={(e) => {
                  const other = others.find((o) => o.offerId === e.target.value);
                  setCopyFrom("");
                  if (!other) return;
                  setDrafts(other.questions.map(toDraft));
                  setLimit(other.timeLimitMinutes);
                  toast.success(t("copied", { title: other.title }));
                }}
                className="h-9 max-w-48 cursor-pointer truncate bg-transparent font-medium outline-none"
              >
                <option value="">{t("copyShort")}</option>
                {others.map((o) => (
                  <option key={o.offerId} value={o.offerId}>
                    {o.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* The recruiter's own words to the AI, sent from the field itself or by « Suggérer… ». */}
      <div className="space-y-1.5">
        <label htmlFor={instructionsId} className="block font-medium text-sm">
          {t("instructionsLabel")}
        </label>
        <div className="relative">
          <textarea
            id={instructionsId}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !suggest.isPending && plan.count > 0) suggest.mutate();
            }}
            maxLength={SUGGEST_INSTRUCTIONS_MAX}
            rows={2}
            placeholder={t("instructionsPlaceholder")}
            className="block w-full resize-y rounded-2xl bg-page py-3 pr-14 pl-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <button
            type="button"
            onClick={() => suggest.mutate()}
            disabled={suggest.isPending || plan.count === 0 || !instructions.trim()}
            aria-label={t("instructionsSend")}
            title={t("instructionsSend")}
            className="absolute right-2.5 bottom-2.5 flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
          >
            {suggest.isPending ? <Loader className="size-4 animate-spin" /> : <IconArrowUp className="size-4" />}
          </button>
        </div>
        {capped ? (
          <span className="block text-muted-foreground text-xs">{t("askedCapped", { max: plan.count })}</span>
        ) : (
          drafts.some((d) => !isBlankDraft(d)) && <span className="block text-muted-foreground text-xs">{t("replaceHint")}</span>
        )}
      </div>

      {/* How long, once started: a row of its own, the reason beneath. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-page p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-muted-foreground">
          <IconClock className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium text-sm">{t("timeLabel")}</p>
          <p className="text-muted-foreground text-xs leading-relaxed">{t("timeHint")}</p>
        </div>
        <PillSelect
          value={limit ?? ""}
          aria-label={t("timeLabel")}
          onChange={(e) => setLimit(e.target.value ? Number(e.target.value) : null)}
          className="w-full sm:w-44"
        >
          {TEST_TIME_LIMITS.map((m) => (
            <option key={m ?? "none"} value={m ?? ""}>
              {m ? t("minutesLong", { minutes: m }) : t("noLimit")}
            </option>
          ))}
        </PillSelect>
      </div>

      {drafts.length === 0 && suggest.isPending ? (
        <div className="flex items-center gap-3 rounded-2xl bg-page p-4 text-muted-foreground text-sm">
          <Loader className="size-4 shrink-0 animate-spin" />
          {t("preparing")}
        </div>
      ) : (
        <>
          <ol className="space-y-3">
            {drafts.map((d, i) => (
              // Edited in place, removed but never reordered: the index is its key.
              <li key={i}>
                <DraftEditor
                  n={i + 1}
                  draft={d}
                  onChange={(next) => set(i, next)}
                  onRemove={drafts.length > 1 ? () => setDrafts((all) => all.filter((_, j) => j !== i)) : undefined}
                />
              </li>
            ))}
          </ol>
          {drafts.length < TEST_QUESTIONS_MAX ? (
            <button
              type="button"
              onClick={() => setDrafts((all) => [...all, blankDraft()])}
              className="inline-flex items-center gap-1.5 font-medium text-sm underline-offset-4 hover:underline"
            >
              <IconPlus className="size-4" />
              {t("add")}
            </button>
          ) : (
            <p className="text-muted-foreground text-xs">{t("full", { max: TEST_QUESTIONS_MAX })}</p>
          )}
        </>
      )}
    </>
  );
}

function DraftEditor({
  n,
  draft: d,
  onChange,
  onRemove,
}: Readonly<{ n: number; draft: TestDraft; onChange: (next: TestDraft) => void; onRemove?: () => void }>) {
  const t = useTranslations("offers.test");
  const tc = useTranslations("offers.candidate");
  return (
    <div className="space-y-3 rounded-2xl bg-page/60 p-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-muted-foreground text-sm">{n}.</span>
        <div role="radiogroup" aria-label={t("kindLabel")} className="flex flex-1 flex-wrap gap-1.5">
          {KINDS.map(({ kind, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={d.kind === kind}
              onClick={() => d.kind !== kind && onChange(withTestKind(d, kind))}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl px-3 font-medium text-xs transition-colors",
                d.kind === kind ? "bg-selected text-selected-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {t(`kind.${kind}`)}
            </button>
          ))}
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={t("remove")}
            title={t("remove")}
            className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground"
          >
            <IconX className="size-4" />
          </button>
        )}
      </div>
      <textarea
        value={d.label}
        onChange={(e) => onChange({ ...d, label: e.target.value })}
        maxLength={TEST_LABEL_MAX}
        // Grows with the question; the rows are for browsers that cannot.
        rows={Math.min(6, Math.max(2, Math.ceil(d.label.length / 60)))}
        placeholder={t("labelPlaceholder")}
        aria-label={t("label", { n })}
        className="field-sizing-content min-h-[4.75rem] w-full min-w-0 resize-none rounded-xl bg-card px-4 py-3 font-medium text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />

      {d.kind === "CHOICE" && (
        <div className="space-y-2">
          <p className="text-muted-foreground text-xs">{t("choiceHint")}</p>
          {d.options.map((o, i) => {
            const right = d.correct.includes(i);
            return (
              // Options are edited in place: the index is their key.
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={right}
                  aria-label={t("markRight", { n: i + 1 })}
                  title={t("markRight", { n: i + 1 })}
                  onClick={() => onChange({ ...d, correct: right ? d.correct.filter((c) => c !== i) : [...d.correct, i] })}
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                    right ? "bg-chip-green text-chip-green-foreground" : "bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <IconCheck className="size-4" />
                </button>
                <input
                  value={o}
                  onChange={(e) => onChange({ ...d, options: d.options.map((x, j) => (j === i ? e.target.value : x)) })}
                  maxLength={TEST_OPTION_MAX}
                  placeholder={t("option", { n: i + 1 })}
                  aria-label={t("option", { n: i + 1 })}
                  className={cn(FIELD, "h-9 flex-1 bg-card")}
                />
                {d.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => onChange(withoutOption(d, i))}
                    aria-label={t("removeOption")}
                    title={t("removeOption")}
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground"
                  >
                    <IconX className="size-4" />
                  </button>
                )}
              </div>
            );
          })}
          {d.options.length < TEST_OPTIONS_MAX && (
            <button
              type="button"
              onClick={() => onChange({ ...d, options: [...d.options, ""] })}
              className="inline-flex items-center gap-1.5 font-medium text-xs underline-offset-4 hover:underline"
            >
              <IconPlus className="size-3.5" />
              {t("addOption")}
            </button>
          )}
        </div>
      )}

      {d.kind === "YES_NO" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground text-xs">{t("rightAnswer")}</span>
          {(["yes", "no"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={d.yes === v}
              onClick={() => onChange({ ...d, yes: v })}
              className={cn(
                "h-9 rounded-xl px-4 font-medium text-sm",
                d.yes === v ? "bg-chip-green text-chip-green-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {tc(v)}
            </button>
          ))}
        </div>
      )}

      {d.kind === "NUMBER" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground text-xs">{t("rightAnswer")}</span>
          <input
            value={d.min}
            onChange={(e) => onChange({ ...d, min: e.target.value })}
            inputMode="decimal"
            aria-label={t("rightAnswer")}
            className={cn(FIELD, "h-9 w-28 bg-card")}
          />
          <span className="text-muted-foreground text-xs">{t("upTo")}</span>
          <input
            value={d.max}
            onChange={(e) => onChange({ ...d, max: e.target.value })}
            inputMode="decimal"
            placeholder={t("optional")}
            aria-label={t("upTo")}
            className={cn(FIELD, "h-9 w-28 bg-card")}
          />
        </div>
      )}

      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground text-xs">{t("points")}</span>
        <PillSelect value={d.points} onChange={(e) => onChange({ ...d, points: Number(e.target.value) })} className="w-24">
          {Array.from({ length: TEST_POINTS_MAX }, (_, i) => i + 1).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </PillSelect>
      </label>
    </div>
  );
}

/**
 * A native select in a pill, with its own chevron kept off the edge (the
 * browser's own sits flush against it).
 */
function PillSelect({ className, children, ...props }: Readonly<React.ComponentProps<"select">>) {
  return (
    <span className={cn("relative inline-flex", className)}>
      <select
        {...props}
        className="h-10 w-full cursor-pointer appearance-none rounded-full bg-card pr-10 pl-4 font-medium text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </select>
      <IconChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}
