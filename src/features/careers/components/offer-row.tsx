"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconChevronRight, IconClock, IconUsers } from "@tabler/icons-react";

import type { Locale } from "#/i18n/config";
import type { CareersCompany, CareersOfferSummary } from "#/lib/api/careers-controller";
import { cn } from "#/lib/utils";
import { offerBadges, offerPay, type OfferBadge } from "../offer-facts";
import { offerPlace } from "./careers-shell";
import { OfferCover } from "./offer-cover";

function Badge({ badge }: Readonly<{ badge: OfferBadge }>) {
  const t = useTranslations("careers.embed");
  const base = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-xs";
  if (badge.kind === "new") return <span className={cn(base, "bg-brand-lime text-[#0f2414]")}>{t("new")}</span>;
  if (badge.kind === "closing")
    return (
      <span className={cn(base, "bg-page")}>
        <IconClock aria-hidden className="size-3.5" />
        {t("closing", { days: badge.days })}
      </span>
    );
  return (
    <span className={cn(base, "bg-page")}>
      <IconUsers aria-hidden className="size-3.5" />
      {t("posts", { count: badge.count })}
    </span>
  );
}

/** An offer on the careers page: its picture, title, where, what contract, how much. */
export function OfferRow({
  offer: o,
  company,
  href,
}: Readonly<{ offer: CareersOfferSummary; company: Pick<CareersCompany, "name" | "logoUrl" | "coverUrl">; href: string }>) {
  const t = useTranslations("careers");
  const labels = useTranslations("labels");
  const locale = useLocale() as Locale;
  const facts = [
    offerPlace(o, t("place.remote")),
    labels(`employmentType.${o.employmentType}`),
    offerPay(o, locale, (flow) => labels(`paymentSuffix.${flow}`)),
  ].filter(Boolean);
  const badges = offerBadges(o);
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-3xl bg-card p-3 pr-4 transition-colors hover:bg-card/80 sm:pr-5"
    >
      <OfferCover offer={o} company={company} compact className="aspect-[4/3] w-20 shrink-0 rounded-2xl sm:w-28" />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate font-semibold text-[16px]">{o.title}</span>
        <span className="block truncate text-muted-foreground text-sm">{facts.join(" · ")}</span>
        {badges.length > 0 && (
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {badges.map((b) => (
              <Badge key={b.kind} badge={b} />
            ))}
          </span>
        )}
      </span>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414]">
        <IconChevronRight className="size-4" />
      </span>
    </Link>
  );
}
