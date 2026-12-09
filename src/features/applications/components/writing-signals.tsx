"use client";

import { IconPencilQuestion } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

import type { AiReason, WritingSignals as Signals } from "#/lib/api/careers-controller";

/** « Rédaction à vérifier »: discreet, a hint and no verdict. Opens the details. */
export function WritingSignalsChip({ onOpen }: Readonly<{ onOpen: () => void }>) {
  const t = useTranslations("offers.candidate.signals");
  return (
    <button
      type="button"
      title={t("chipHint")}
      onClick={onOpen}
      className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 font-medium text-[11px] text-muted-foreground hover:text-foreground"
    >
      <IconPencilQuestion className="size-3.5" />
      {t("chip")}
    </button>
  );
}

/** What each hint rests on, for the business to judge. */
export function WritingSignals({ signals }: Readonly<{ signals: Signals }>) {
  const t = useTranslations("offers.candidate.signals");
  return (
    <div className="space-y-3 rounded-2xl bg-card p-4 text-sm">
      <p className="font-medium">{t("chip")}</p>
      {signals.answers.map((a) => (
        <div key={a.label} className="space-y-1">
          <p className="text-muted-foreground">{a.label}</p>
          {a.pasted !== null && <p>{t("pasted", { percent: a.pasted })}</p>}
          {a.similarTo.map((s) => (
            <p key={s.applicationId}>{t("similar", { name: s.name })}</p>
          ))}
          {a.ai && <Reasons title={t("answerAi")} reasons={a.ai} />}
        </div>
      ))}
      {signals.cv && (
        <div className="space-y-1">
          <p className="text-muted-foreground">{t("cv")}</p>
          <Reasons title={t("cvAi")} reasons={signals.cv} />
        </div>
      )}
      <p className="text-muted-foreground text-xs">{t("note")}</p>
    </div>
  );
}

function Reasons({ title, reasons }: Readonly<{ title: string; reasons: AiReason[] }>) {
  const t = useTranslations("offers.candidate.signals");
  return (
    <>
      <p>{title}</p>
      <ul className="space-y-1 pl-3 text-xs">
        {reasons.map((r) => (
          <li key={r.quote}>
            <span className="italic">{t("quote", { quote: r.quote })}</span> <span className="text-muted-foreground">{r.why}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
