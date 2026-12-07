"use client";

import { useTranslations } from "next-intl";

/** « 5/10 pts »: what an answer got on a scored question. Nothing on another. */
export function PointsChip({ points, max }: Readonly<{ points?: number | null; max?: number | null }>) {
  const t = useTranslations("offers.candidate");
  if (typeof points !== "number" || typeof max !== "number" || max <= 0) return null;
  return (
    <span className="shrink-0 rounded-full bg-foreground/[0.07] px-2 py-0.5 font-medium text-[11px] text-muted-foreground tabular-nums">
      {t("points", { points, max })}
    </span>
  );
}
