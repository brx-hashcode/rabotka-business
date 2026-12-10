"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconCircleCheck, IconClockHour4, IconUsersGroup } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { addReferences, candidateStatusKey, type CandidateReferences, type RefereeInput } from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

const EMPTY: RefereeInput = { name: "", email: "", relationship: "", company: "" };
const field = "h-11 w-full rounded-xl bg-page px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * « Références » on the candidate's status page: the business asked for some;
 * the candidate names who can speak about their work, and each referee gets a
 * short form by e-mail. What they answer goes to the business only.
 */
export function ReferencesCard({ token, business, references }: Readonly<{ token: string; business: string; references: CandidateReferences }>) {
  const t = useTranslations("careers.status.references");
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<RefereeInput[]>(() => Array.from({ length: Math.max(1, references.room) }, () => ({ ...EMPTY })));
  const add = useMutation({
    mutationFn: (referees: RefereeInput[]) => addReferences(token, referees),
    onSuccess: (next) => {
      queryClient.setQueryData(candidateStatusKey(token), next);
      setRows([{ ...EMPTY }]);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: candidateStatusKey(token) }),
  });

  const filled = rows.filter((r) => r.name.trim() || r.email.trim() || r.relationship.trim());
  const complete = filled.length > 0 && filled.every((r) => r.name.trim() && r.email.trim() && r.relationship.trim());
  const set = (i: number, patch: Partial<RefereeInput>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const shownRows = rows.slice(0, references.room);

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-[#0f2414]">
          <IconUsersGroup className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-lg leading-tight">{t("title", { business })}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {references.room > 0 ? t("body", { business, count: references.asked }) : t("allNamed", { business })}
          </p>
        </div>
      </div>

      {references.references.length > 0 && (
        <ul className="space-y-2">
          {references.references.map((r, i) => (
            <li key={`${r.name}-${i}`} className="flex items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="block truncate text-muted-foreground text-xs">{[r.relationship, r.company].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground text-xs">
                {r.status === "DONE" ? <IconCircleCheck className="size-4 text-chip-green-foreground" /> : <IconClockHour4 className="size-4" />}
                {t(`state.${r.status}`)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {references.room > 0 && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!add.isPending && complete)
              add.mutate(
                filled.map((r) => ({
                  name: r.name.trim(),
                  email: r.email.trim(),
                  relationship: r.relationship.trim(),
                  ...(r.company?.trim() ? { company: r.company.trim() } : {}),
                })),
              );
          }}
        >
          {shownRows.map((r, i) => (
            <fieldset key={i} className="space-y-2 rounded-2xl bg-page/60 p-3">
              <legend className="sr-only">{t("referee", { n: i + 1 })}</legend>
              {shownRows.length > 1 && <p className="px-1 font-medium text-muted-foreground text-xs">{t("referee", { n: i + 1 })}</p>}
              <input
                value={r.name}
                onChange={(e) => set(i, { name: e.target.value })}
                placeholder={t("name")}
                aria-label={t("name")}
                maxLength={120}
                autoComplete="off"
                className={field}
              />
              <input
                type="email"
                value={r.email}
                onChange={(e) => set(i, { email: e.target.value })}
                placeholder={t("email")}
                aria-label={t("email")}
                maxLength={200}
                autoComplete="off"
                className={field}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={r.relationship}
                  onChange={(e) => set(i, { relationship: e.target.value })}
                  placeholder={t("relationship")}
                  aria-label={t("relationship")}
                  maxLength={120}
                  className={field}
                />
                <input
                  value={r.company ?? ""}
                  onChange={(e) => set(i, { company: e.target.value })}
                  placeholder={t("company")}
                  aria-label={t("company")}
                  maxLength={120}
                  className={field}
                />
              </div>
            </fieldset>
          ))}
          {rows.length < references.room && (
            <button
              type="button"
              onClick={() => setRows((all) => [...all, { ...EMPTY }])}
              className="font-medium text-sm underline-offset-4 hover:underline"
            >
              {t("addAnother")}
            </button>
          )}
          <p className="text-muted-foreground text-xs leading-relaxed">{t("privacy", { business })}</p>
          {add.isError && <p className="text-destructive text-sm">{friendlyError(add.error, t("failed"))}</p>}
          <button
            type="submit"
            disabled={add.isPending || !complete}
            title={whyNot([add.isPending, "wait"], [!complete, { say: t("incomplete") }])}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-40"
          >
            {add.isPending && <Loader className="size-4 animate-spin" />}
            {t("send")}
          </button>
        </form>
      )}
    </section>
  );
}
