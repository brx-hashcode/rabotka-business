"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconListCheck, IconLock, IconMessage, IconPencil, IconPlus, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Bone } from "#/components/page-skeletons";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import {
  candidateKey,
  getScorecard,
  rateCandidate,
  setCriteria,
  type ApplicationKind,
  type Criterion,
  type Scorecard,
} from "#/lib/api/candidate-notes-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn, getInitials } from "#/lib/utils";
import { canHire } from "../member-access";
import { useMember } from "../use-member";

const RATINGS = [1, 2, 3, 4, 5] as const;
const MAX_CRITERIA = 8;

/**
 * « Grille d'entretien »: my 1–5 on each of the offer's criteria, saved on
 * the click. The team's ratings show once I have rated every criterion, so
 * nobody copies the first one in.
 */
export function ScorecardSection({ kind, id, onChanged }: Readonly<{ kind: ApplicationKind; id: string; onChanged: () => void }>) {
  const t = useTranslations("team.scorecard");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const friendly = useFriendlyError();
  const queryClient = useQueryClient();
  const hire = canHire(useMember().role);
  const key = [...candidateKey(kind, id), "scorecard"];
  const card = useQuery({ queryKey: key, queryFn: () => getScorecard(kind, id) });
  const [editing, setEditing] = useState(false);
  const [commenting, setCommenting] = useState<string | null>(null);
  const one = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 1 });

  const rate = useMutation({
    mutationFn: (r: { criterionId: string; rating: number | null; comment?: string | null }) => rateCandidate(kind, id, [r]),
    onSuccess: (next) => {
      queryClient.setQueryData(key, next);
      onChanged();
    },
    onError: (err) => toast.error(friendly(err, t("saveFailed"))),
  });

  if (card.isLoading) return <Bone className="h-40 rounded-2xl" />;
  if (card.isError || !card.data) return <p className="rounded-2xl bg-page p-3.5 text-sm">{t("loadFailed")}</p>;
  const s = card.data;
  const mine = new Map(s.mine.map((r) => [r.criterionId, r]));
  const teamOn = new Map((s.team?.criteria ?? []).map((c) => [c.criterionId, c]));
  const others = s.raters - (s.mine.length > 0 ? 1 : 0);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium text-sm">
          <IconListCheck className="size-4" />
          {t("title")}
        </p>
        {hire && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground text-xs hover:text-foreground"
          >
            <IconPencil className="size-3.5" />
            {t("editCriteria")}
          </button>
        )}
      </div>

      {editing ? (
        <CriteriaEditor
          offerId={s.offerId}
          criteria={s.criteria}
          onDone={() => {
            setEditing(false);
            // Every candidate of the offer is rated on the new grid.
            void queryClient.invalidateQueries({ queryKey: ["candidate-team"] });
          }}
        />
      ) : (
        <ul className="space-y-2">
          {s.criteria.map((c) => {
            const m = mine.get(c.id);
            const team = teamOn.get(c.id);
            return (
              <li key={c.id} className="space-y-2 rounded-2xl bg-page p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 font-medium text-sm">{c.label}</p>
                  {team && team.average !== null && (
                    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                      {t("teamAverage", { average: one.format(team.average) })}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div role="group" aria-label={t("rateLabel", { criterion: c.label })} className="flex flex-1 gap-1">
                    {RATINGS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={m?.rating === n}
                        disabled={rate.isPending}
                        title={whyNot([rate.isPending, "wait"]) ?? t(`level.${n}`)}
                        onClick={() => rate.mutate({ criterionId: c.id, rating: m?.rating === n ? null : n, comment: m?.comment ?? null })}
                        className={cn(
                          "h-9 flex-1 rounded-full font-semibold text-sm tabular-nums transition-colors disabled:opacity-60",
                          m?.rating === n
                            ? "bg-brand-lime text-[#0f2414]"
                            : m && n < m.rating
                              ? "bg-brand-lime/30 text-foreground"
                              : "bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!m}
                    title={m ? t("comment") : t("commentFirst")}
                    aria-pressed={commenting === c.id}
                    onClick={() => setCommenting(commenting === c.id ? null : c.id)}
                    className={cn(
                      "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-card disabled:opacity-40",
                      m?.comment ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <IconMessage className="size-4" />
                  </button>
                </div>
                {m && commenting === c.id && (
                  <CommentField
                    initial={m.comment ?? ""}
                    saving={rate.isPending}
                    onSave={(comment) => {
                      rate.mutate({ criterionId: c.id, rating: m.rating, comment: comment || null });
                      setCommenting(null);
                    }}
                  />
                )}
                {m?.comment && commenting !== c.id && <p className="px-1 text-muted-foreground text-xs leading-relaxed">{m.comment}</p>}
              </li>
            );
          })}
        </ul>
      )}

      {!editing && (s.team ? <TeamRatings scorecard={s} /> : (
        <p className="flex items-start gap-2 rounded-2xl bg-page p-3.5 text-muted-foreground text-xs leading-relaxed">
          <IconLock className="mt-0.5 size-3.5 shrink-0" />
          {others > 0 ? t("hidden", { count: others }) : t("nobodyYet")}
        </p>
      ))}
    </section>
  );
}

function CommentField({ initial, saving, onSave }: Readonly<{ initial: string; saving: boolean; onSave: (comment: string) => void }>) {
  const t = useTranslations("team.scorecard");
  const [draft, setDraft] = useState(initial);
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft.trim());
      }}
    >
      <input
        aria-label={t("comment")}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={500}
        autoFocus
        placeholder={t("commentPlaceholder")}
        className="h-9 min-w-0 flex-1 rounded-full bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <button
        type="submit"
        disabled={saving}
        title={saving ? t("saving") : undefined}
        className="inline-flex h-9 shrink-0 items-center rounded-full bg-ink px-4 font-medium text-sm text-white disabled:opacity-50"
      >
        {t("save")}
      </button>
    </form>
  );
}

/** Everyone's, once I have rated: the overall average, then each member's. */
function TeamRatings({ scorecard: s }: Readonly<{ scorecard: Scorecard }>) {
  const t = useTranslations("team.scorecard");
  const locale = useLocale() as Locale;
  const one = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 1 });
  const label = new Map(s.criteria.map((c) => [c.id, c.label]));
  const team = s.team!;
  return (
    <div className="space-y-3 rounded-2xl bg-page p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-medium text-sm">{t("teamTitle", { count: team.members.length })}</p>
        {team.average !== null && (
          <p className="font-semibold text-lg tabular-nums">
            {one.format(team.average)}
            <span className="font-normal text-muted-foreground text-xs"> / 5</span>
          </p>
        )}
      </div>
      <ul className="space-y-2.5">
        {team.members.map((m) => (
          <li key={m.member.id} className="space-y-1.5">
            <p className="flex items-center gap-2 text-sm">
              <span className="flex size-6 items-center justify-center rounded-full bg-card font-semibold text-[10px]">{getInitials(m.member.name)}</span>
              <span className="font-medium">{m.member.name}</span>
            </p>
            <ul className="flex flex-wrap gap-1.5 pl-8">
              {m.ratings.map((r) => (
                <li key={r.criterionId} title={r.comment ?? undefined} className="rounded-full bg-card px-2 py-0.5 text-xs">
                  {label.get(r.criterionId)} <span className="font-semibold tabular-nums">{r.rating}</span>
                </li>
              ))}
            </ul>
            {m.ratings.some((r) => r.comment) && (
              <ul className="space-y-0.5 pl-8">
                {m.ratings
                  .filter((r) => r.comment)
                  .map((r) => (
                    <li key={r.criterionId} className="text-muted-foreground text-xs leading-relaxed">
                      <span className="font-medium text-foreground">{label.get(r.criterionId)} :</span> {r.comment}
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** « Modifier les critères »: the offer's grid, for every candidate of it. */
function CriteriaEditor({ offerId, criteria, onDone }: Readonly<{ offerId: string; criteria: Criterion[]; onDone: () => void }>) {
  const t = useTranslations("team.scorecard");
  const whyNot = useWhyNot();
  const friendly = useFriendlyError();
  const [rows, setRows] = useState<{ id?: string; label: string; key: string }[]>(
    criteria.map((c) => ({ id: c.id, label: c.label, key: c.id })),
  );
  const save = useMutation({
    mutationFn: () => setCriteria(offerId, rows.map(({ id, label }) => ({ ...(id ? { id } : {}), label: label.trim() }))),
    onSuccess: onDone,
    onError: (err) => toast.error(friendly(err, t("criteriaFailed"))),
  });
  const blank = rows.some((r) => r.label.trim().length < 2);
  const full = rows.length >= MAX_CRITERIA;

  return (
    <div className="space-y-3 rounded-2xl bg-page p-3.5">
      <p className="text-muted-foreground text-xs leading-relaxed">{t("criteriaNote")}</p>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-2">
            <input
              aria-label={t("criterionLabel", { n: i + 1 })}
              value={r.label}
              maxLength={120}
              onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, label: e.target.value } : x)))}
              className="h-10 min-w-0 flex-1 rounded-full bg-card px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              disabled={rows.length <= 1}
              title={rows.length <= 1 ? t("keepOne") : t("removeCriterion")}
              onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              <IconX className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={full}
        title={full ? t("full", { max: MAX_CRITERIA }) : undefined}
        onClick={() => setRows([...rows, { label: "", key: `new-${Date.now()}` }])}
        className="inline-flex items-center gap-1.5 font-medium text-sm disabled:opacity-40"
      >
        <IconPlus className="size-4" />
        {t("addCriterion")}
      </button>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="inline-flex h-9 items-center rounded-full bg-card px-4 font-medium text-sm">
          {t("cancel")}
        </button>
        <button
          type="button"
          disabled={blank || save.isPending}
          title={whyNot([save.isPending, "wait"], [blank, { say: t("nameEach") }])}
          onClick={() => save.mutate()}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 font-medium text-sm text-white disabled:opacity-50"
        >
          {save.isPending && <Loader className="size-4 animate-spin" />}
          {t("save")}
        </button>
      </div>
    </div>
  );
}
