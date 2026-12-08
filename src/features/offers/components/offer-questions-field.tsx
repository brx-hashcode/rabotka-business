"use client";

import {
  IconAlignLeft,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconFileText,
  IconHash,
  IconListCheck,
  IconMicrophone,
  IconPaperclip,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";

import { useTranslations } from "next-intl";

import type { Locale } from "#/i18n/config";
import { contentMessages } from "#/i18n/content";

import { Input } from "#/components/ui/input";
import type { OfferQuestion, QuestionKind, QuestionScoring } from "#/lib/api/offer-controller";
import { cn } from "#/lib/utils";
import {
  blankQuestion,
  CAN_KNOCK_OUT,
  CAN_SCORE,
  MAX_POINTS,
  MAX_QUESTIONS,
  MAX_STEPS,
  points,
  questionProblem,
  startScoring,
  suggestions,
  withKind,
} from "../offer-questions";

const KINDS: { kind: QuestionKind; icon: typeof IconCheck }[] = [
  { kind: "YES_NO", icon: IconCircleCheck },
  { kind: "CHOICE", icon: IconListCheck },
  { kind: "SHORT_TEXT", icon: IconAlignLeft },
  { kind: "LONG_TEXT", icon: IconFileText },
  { kind: "NUMBER", icon: IconHash },
  { kind: "DATE", icon: IconCalendar },
  { kind: "FILE", icon: IconPaperclip },
  { kind: "VOICE", icon: IconMicrophone },
];
const INPUT = "h-11 rounded-xl border-0 bg-card px-4 text-base shadow-none md:text-[15px]";

function Toggle({
  on,
  label,
  title,
  disabled,
  onChange,
}: Readonly<{ on: boolean; label: string; title?: string; disabled?: boolean; onChange: (on: boolean) => void }>) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      title={title}
      className="inline-flex items-center gap-2 text-sm disabled:opacity-50"
    >
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-whatsapp-dark" : "bg-foreground/15")}>
        <span className={cn("absolute top-0.5 left-0 size-4 rounded-full bg-white transition-transform", on ? "translate-x-4.5" : "translate-x-0.5")} />
      </span>
      {label}
    </button>
  );
}

function Pill({ on, children, onClick }: Readonly<{ on: boolean; children: React.ReactNode; onClick: () => void }>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium text-sm",
        on ? "bg-selected text-selected-foreground" : "bg-page text-muted-foreground hover:text-foreground",
      )}
    >
      {on && <IconCheck className="size-3.5" />}
      {children}
    </button>
  );
}

/** The eight kinds as tiles, the chosen one saying what the candidate will do. */
function KindPicker({ value, onChange }: Readonly<{ value: QuestionKind; onChange: (kind: QuestionKind) => void }>) {
  const t = useTranslations("offers.questionsField");
  const tq = useTranslations("offers.questions");
  return (
    <div className="space-y-2">
      <p className="font-medium text-muted-foreground text-xs">{t("kind")}</p>
      <div role="radiogroup" aria-label={t("kind")} className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {KINDS.map(({ kind, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={value === kind}
            onClick={() => onChange(kind)}
            className={cn(
              "flex h-11 items-center gap-2 rounded-xl px-3 text-left font-medium text-sm transition-colors",
              value === kind ? "bg-selected text-selected-foreground" : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{tq(`kind.${kind}`)}</span>
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">{tq(`hint.${value}`)}</p>
    </div>
  );
}

/** What an « éliminatoire » keeps: the expected answer, a minimum or a latest date. */
function Threshold({ q, onChange }: Readonly<{ q: OfferQuestion; onChange: (q: OfferQuestion) => void }>) {
  const t = useTranslations("offers.questionsField");
  const tc = useTranslations("offers.candidate");
  if (q.kind === "NUMBER" || q.kind === "DATE") {
    return (
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium">{q.kind === "NUMBER" ? t("atLeast") : t("latest")}</span>
        <Input
          type={q.kind === "NUMBER" ? "number" : "date"}
          min={0}
          inputMode={q.kind === "NUMBER" ? "decimal" : undefined}
          value={q.accepted[0] ?? ""}
          onChange={(e) => onChange({ ...q, accepted: e.target.value ? [e.target.value] : [] })}
          className={cn(INPUT, "w-44 bg-page")}
        />
      </label>
    );
  }
  const choices: [string, string][] =
    q.kind === "YES_NO"
      ? [
          ["yes", tc("yes")],
          ["no", tc("no")],
        ]
      : q.options
          .map((o) => o.trim())
          .filter(Boolean)
          .map((o) => [o, o]);
  return (
    <div className="space-y-2">
      <p className="font-medium text-sm">{q.kind === "YES_NO" ? t("expected") : t("accepted")}</p>
      <div className="flex flex-wrap gap-1.5">
        {choices.map(([v, l]) => (
          <Pill
            key={v}
            on={q.accepted.includes(v)}
            onClick={() =>
              onChange({
                ...q,
                accepted: q.kind === "YES_NO" ? [v] : q.accepted.includes(v) ? q.accepted.filter((a) => a !== v) : [...q.accepted, v],
              })
            }
          >
            {l}
          </Pill>
        ))}
      </div>
    </div>
  );
}

/** A points field: a whole number from 0 to 10. */
function PointsInput({ value, label, onChange }: Readonly<{ value: number; label: string; onChange: (n: number) => void }>) {
  const t = useTranslations("offers.questionsField");
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <Input
        type="number"
        min={0}
        max={MAX_POINTS}
        step={1}
        inputMode="numeric"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(points(e.target.value))}
        className={cn(INPUT, "w-16 bg-page px-2 text-center")}
      />
      <span className="text-muted-foreground text-xs">{t("pts")}</span>
    </span>
  );
}

/**
 * « Noter les réponses »: what each answer is worth, from 0 to 10. The
 * candidate never sees it; the answers' points make a score out of 100.
 */
function Scoring({ q, onChange }: Readonly<{ q: OfferQuestion; onChange: (scoring: QuestionScoring) => void }>) {
  const t = useTranslations("offers.questionsField");
  const tc = useTranslations("offers.candidate");
  const s = q.scoring;
  if (!s) return null;
  if (q.kind === "YES_NO" && "yes" in s) {
    return (
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {(["yes", "no"] as const).map((k) => (
          <label key={k} className="flex items-center gap-3 text-sm">
            <span className="w-10 font-medium">{tc(k)}</span>
            <PointsInput value={s[k]} label={t("pointsFor", { answer: tc(k) })} onChange={(n) => onChange({ ...s, [k]: n })} />
          </label>
        ))}
      </div>
    );
  }
  if (q.kind === "CHOICE" && "points" in s) {
    return (
      <div className="space-y-2">
        {q.options.map((o, oi) =>
          o.trim() ? (
            <label key={oi} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{o}</span>
              <PointsInput
                value={s.points[oi] ?? 0}
                label={t("pointsFor", { answer: o })}
                onChange={(n) => onChange({ points: q.options.map((_, j) => (j === oi ? n : (s.points[j] ?? 0))) })}
              />
            </label>
          ) : null,
        )}
      </div>
    );
  }
  if ((q.kind === "NUMBER" || q.kind === "DATE") && "steps" in s) {
    const number = q.kind === "NUMBER";
    const steps = s.steps as { min?: number | string; until?: string; points: number }[];
    const write = (next: typeof steps) => onChange({ steps: next } as QuestionScoring);
    return (
      <div className="space-y-2">
        {steps.map((st, si) => (
          <div key={si} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{number ? t("fromValue") : t("byDate")}</span>
            <Input
              type={number ? "number" : "date"}
              min={0}
              inputMode={number ? "decimal" : undefined}
              aria-label={number ? t("stepMinimum", { n: si + 1 }) : t("stepDate", { n: si + 1 })}
              value={String(number ? (st.min ?? "") : (st.until ?? ""))}
              onChange={(e) =>
                write(steps.map((x, j) => (j === si ? { ...x, ...(number ? { min: e.target.value } : { until: e.target.value }) } : x)))
              }
              className={cn(INPUT, "w-40 bg-page")}
            />
            <span className="text-muted-foreground">→</span>
            <PointsInput
              value={st.points}
              label={t("stepPoints", { n: si + 1 })}
              onChange={(n) => write(steps.map((x, j) => (j === si ? { ...x, points: n } : x)))}
            />
            {steps.length > 1 && (
              <button
                type="button"
                aria-label={t("removeStep", { n: si + 1 })}
                onClick={() => write(steps.filter((_, j) => j !== si))}
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-page hover:text-foreground"
              >
                <IconTrash className="size-4" />
              </button>
            )}
          </div>
        ))}
        {steps.length < MAX_STEPS && (
          <button
            type="button"
            onClick={() => write([...steps, number ? { min: "", points: 0 } : { until: "", points: 0 }])}
            className="inline-flex items-center gap-1.5 font-medium text-sm text-whatsapp-dark hover:underline"
          >
            <IconPlus className="size-4" />
            {t("addStep")}
          </button>
        )}
        <p className="text-muted-foreground text-xs">{number ? t("stepsNumberHint") : t("stepsDateHint")}</p>
      </div>
    );
  }
  return null;
}

/**
 * « Questions aux candidats »: up to five questions asked when someone
 * applies. An « éliminatoire » one sets aside (without refusing) the
 * applications that answer it otherwise than expected.
 */
export function OfferQuestionsField({
  value,
  onChange,
  language,
}: Readonly<{
  value: OfferQuestion[];
  onChange: (questions: OfferQuestion[]) => void;
  /** The offer's language: candidates read the questions, so the ready ones follow it. */
  language: Locale;
}>) {
  const set = (i: number, q: OfferQuestion) => onChange(value.map((x, j) => (j === i ? q : x)));
  const t = useTranslations("offers.questionsField");
  const tq = useTranslations("offers.questions");
  const unused = suggestions(contentMessages(language).offers.raw("questions.suggestions") as { label: string; options: string[] }[]).filter(
    (s) => !value.some((q) => q.label.trim() === s.label),
  );

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground text-sm">
        {t.rich("intro", { strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span> })}
      </p>

      {value.map((q, i) => {
        const problem = questionProblem(q);
        return (
          <div key={i} className="space-y-4 rounded-2xl bg-page p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card font-semibold text-sm">
                {i + 1}
              </span>
              <Input
                value={q.label}
                onChange={(e) => set(i, { ...q, label: e.target.value })}
                maxLength={140}
                placeholder={t("placeholder")}
                aria-label={t("question", { n: i + 1 })}
                className={INPUT}
              />
              <button
                type="button"
                aria-label={t("removeQuestion", { n: i + 1 })}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-destructive"
              >
                <IconTrash className="size-4" />
              </button>
            </div>

            <div className="space-y-4 sm:pl-11">
              <KindPicker value={q.kind} onChange={(kind) => set(i, withKind(q, kind))} />

              {q.kind === "CHOICE" && (
                <div className="space-y-2">
                  <p className="font-medium text-muted-foreground text-xs">{t("options")}</p>
                  {q.options.map((o, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <Input
                        value={o}
                        onChange={(e) => {
                          const options = q.options.map((x, j) => (j === oi ? e.target.value : x));
                          set(i, { ...q, options, accepted: q.accepted.filter((a) => a !== o) });
                        }}
                        maxLength={60}
                        placeholder={t("answer", { n: oi + 1 })}
                        className={INPUT}
                      />
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          aria-label={t("removeAnswer", { n: oi + 1 })}
                          onClick={() =>
                            set(i, {
                              ...q,
                              options: q.options.filter((_, j) => j !== oi),
                              accepted: q.accepted.filter((a) => a !== o),
                              scoring:
                                q.scoring && "points" in q.scoring
                                  ? { points: q.scoring.points.filter((_, j) => j !== oi) }
                                  : q.scoring,
                            })
                          }
                          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground"
                        >
                          <IconTrash className="size-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {q.options.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        set(i, {
                          ...q,
                          options: [...q.options, ""],
                          scoring: q.scoring && "points" in q.scoring ? { points: [...q.scoring.points, 0] } : q.scoring,
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-medium text-sm text-whatsapp-dark hover:underline"
                    >
                      <IconPlus className="size-4" />
                      {t("addAnswer")}
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <Toggle
                  on={q.knockout ? true : q.required}
                  disabled={q.knockout}
                  label={t("required")}
                  title={q.knockout ? t("alwaysAsked") : undefined}
                  onChange={(required) => set(i, { ...q, required })}
                />
                {CAN_KNOCK_OUT.includes(q.kind) && (
                  <Toggle
                    on={q.knockout}
                    label={t("knockout")}
                    onChange={(knockout) => set(i, { ...q, knockout, required: knockout ? true : q.required, accepted: [] })}
                  />
                )}
                {CAN_SCORE.includes(q.kind) && (
                  <Toggle
                    on={!!q.scoring}
                    label={t("scored")}
                    title={t("scoredHint")}
                    onChange={(on) => set(i, { ...q, scoring: on ? startScoring(q) : null })}
                  />
                )}
              </div>

              {q.knockout && (
                <div className="rounded-xl bg-card p-3.5">
                  <Threshold q={q} onChange={(next) => set(i, next)} />
                </div>
              )}

              {q.scoring && (
                <div className="space-y-2.5 rounded-xl bg-card p-3.5">
                  <p className="font-medium text-sm">{t("pointsTitle")}</p>
                  <Scoring q={q} onChange={(scoring) => set(i, { ...q, scoring })} />
                </div>
              )}

              {problem && <p className="text-destructive text-sm">{tq(`problem.${problem}`)}</p>}
            </div>
          </div>
        );
      })}

      {value.length < MAX_QUESTIONS && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onChange([...value, blankQuestion()])}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-page px-4 font-medium text-sm hover:bg-page/70"
          >
            <IconPlus className="size-4" />
            {t("add")}
          </button>
          {unused.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {unused.slice(0, 5).map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => onChange([...value, { ...s, options: [...s.options], accepted: [...s.accepted] }])}
                  className="rounded-full bg-page px-3 py-1.5 text-left text-muted-foreground text-xs hover:text-foreground"
                >
                  + {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
