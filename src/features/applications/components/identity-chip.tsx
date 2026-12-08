"use client";

import { IconShieldCheck, IconShieldQuestion, IconShieldX, IconHourglass } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";

import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { CandidateIdentity } from "#/lib/api/careers-controller";
import { cn } from "#/lib/utils";

const LOOK = {
  REQUESTED: { icon: IconHourglass, className: "bg-card text-muted-foreground" },
  VERIFIED: { icon: IconShieldCheck, className: "bg-chip-green text-chip-green-foreground" },
  TO_REVIEW: { icon: IconShieldQuestion, className: "bg-chip-amber text-chip-amber-foreground" },
  NOT_VERIFIED: { icon: IconShieldX, className: "bg-destructive/10 text-destructive" },
} as const;

/**
 * « Vérifier l'identité »: where the request stands. The outcome only: the
 * business never sees the candidate's data nor why it was not verified.
 */
export function IdentityChip({ identity }: Readonly<{ identity: CandidateIdentity }>) {
  const t = useTranslations("offers.candidate.identity");
  const locale = useLocale() as Locale;
  // A request past its date turns « Non vérifiée » with the hourly sweep.
  const status = identity.status;
  const { icon: Icon, className } = LOOK[status];
  const date = new Date(identity.expiresAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  return (
    <span
      title={t(`hint.${status}`, { date })}
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[11px]", className)}
    >
      <Icon className="size-3.5" />
      {t(`chip.${status}`)}
    </span>
  );
}

/** A request the candidate may still answer: no second one meanwhile. */
export function identityOpen(identity: CandidateIdentity | null | undefined) {
  return identity?.status === "REQUESTED" && new Date(identity.expiresAt).getTime() > Date.now();
}
