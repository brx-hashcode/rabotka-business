"use client";

import { useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconArrowRight, IconChevronRight, IconClock, IconUsers } from "@tabler/icons-react";

import type { Locale } from "#/i18n/config";
import type { CareersCompany, CareersOfferSummary } from "#/lib/api/careers-controller";
import { cn } from "#/lib/utils";
import { offerBadges, offerPay, publishedAgo, type OfferBadge } from "../offer-facts";
import { offerPlace } from "./careers-shell";
import { OfferCover } from "./offer-cover";

type Company = Pick<CareersCompany, "name" | "logoUrl" | "coverUrl">;

type CardProps = {
  offer: CareersOfferSummary;
  company: Company;
  href: string;
  /**
   * The surface the card stands on: `page` cards on the business's own site
   * (the host's background behind), `card` cards on the careers page.
   */
  tone?: "page" | "card";
  /** In another site's frame: the offer's page opens in a new tab. */
  external?: boolean;
  /** A plain click opens the offer here instead; ⌘/Ctrl-click still opens its page. */
  onOpen?: () => void;
  /** The visitor is about to open it (hover, focus): time to load it. */
  onIntent?: () => void;
};

/** Where, what contract, how much: the line of chips under a title. */
function useChips(o: CareersOfferSummary): string[] {
  const t = useTranslations("careers");
  const labels = useTranslations("labels");
  const locale = useLocale() as Locale;
  return [
    offerPlace(o, t("place.remote")),
    labels(`employmentType.${o.employmentType}`),
    offerPay(o, locale, (flow) => labels(`paymentSuffix.${flow}`)),
  ].filter((c): c is string => Boolean(c));
}

/** `on`: what the badge stands on — a photo, or a card of either tone. */
function Badge({ badge, on }: Readonly<{ badge: OfferBadge; on: "photo" | "page" | "card" }>) {
  const t = useTranslations("careers.embed");
  const base = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-xs";
  if (badge.kind === "new") return <span className={cn(base, "bg-brand-lime text-[#0f2414]")}>{t("new")}</span>;
  const neutral = on === "photo" ? "bg-card/95 text-foreground" : on === "page" ? "bg-card text-foreground" : "bg-page text-foreground";
  if (badge.kind === "closing")
    return (
      <span className={cn(base, neutral)}>
        <IconClock aria-hidden className="size-3.5" />
        {t("closing", { days: badge.days })}
      </span>
    );
  return (
    <span className={cn(base, neutral)}>
      <IconUsers aria-hidden className="size-3.5" />
      {t("posts", { count: badge.count })}
    </span>
  );
}

/** A real link, so it can be opened in a new tab; `onOpen` takes the plain click. */
function CardLink({
  href,
  external,
  onOpen,
  onIntent,
  className,
  children,
}: Readonly<Pick<CardProps, "href" | "external" | "onOpen" | "onIntent"> & { className: string; children: React.ReactNode }>) {
  const t = useTranslations("careers.embed");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const intent = () => {
    if (!onIntent) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(onIntent, 150);
  };
  const cancel = () => clearTimeout(timer.current);
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onOpen || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen();
  };
  const handlers = { onClick: click, onPointerEnter: intent, onPointerLeave: cancel, onFocus: intent, className };
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener" {...handlers}>
        {children}
        {!onOpen && <span className="sr-only"> {t("newTab")}</span>}
      </a>
    );
  }
  return (
    <Link href={href} {...handlers}>
      {children}
    </Link>
  );
}

/** « Publiée il y a 3 jours »: the visitor's clock, which may differ from the server's by a day. */
function Published({ iso }: Readonly<{ iso: string }>) {
  const t = useTranslations("careers.embed");
  const locale = useLocale() as Locale;
  return (
    <span suppressHydrationWarning className="truncate text-muted-foreground text-xs">
      {t("published", { ago: publishedAgo(iso, new Date(), locale) })}
    </span>
  );
}

/** An offer as a card: its photo, title, a few lines, its facts. */
export function OfferTile({ offer: o, company, href, tone = "page", external, onOpen, onIntent }: Readonly<CardProps>) {
  const chips = useChips(o);
  const badges = offerBadges(o);
  const chip = tone === "page" ? "bg-card" : "bg-page";
  return (
    <CardLink
      href={href}
      external={external}
      onOpen={onOpen}
      onIntent={onIntent}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-3xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        tone === "page" ? "bg-page hover:bg-page/70" : "bg-card hover:bg-card/80",
      )}
    >
      <div className="relative">
        <OfferCover offer={o} company={company} className="aspect-[16/9]" />
        {badges.length > 0 && (
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <Badge key={b.kind} badge={b} on="photo" />
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1.5">
          <h3 className="line-clamp-2 font-semibold text-[17px] leading-snug">{o.title}</h3>
          {o.summary && <p className="line-clamp-2 text-muted-foreground text-sm leading-relaxed">{o.summary}</p>}
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <li key={c} className={cn("max-w-full truncate rounded-full px-2.5 py-1 font-medium text-xs", chip)}>
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <Published iso={o.publishedAt} />
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414] transition-transform group-hover:translate-x-0.5">
            <IconArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </CardLink>
  );
}

/** An offer as one row: a small picture, its title and facts. */
export function OfferRow({ offer: o, company, href, tone = "page", external, onOpen, onIntent }: Readonly<CardProps>) {
  const chips = useChips(o);
  const badges = offerBadges(o);
  return (
    <CardLink
      href={href}
      external={external}
      onOpen={onOpen}
      onIntent={onIntent}
      className={cn(
        "group flex items-center gap-4 rounded-3xl p-3 pr-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:pr-5",
        tone === "page" ? "bg-page hover:bg-page/70" : "bg-card hover:bg-card/80",
      )}
    >
      <OfferCover offer={o} company={company} compact className="aspect-[4/3] w-20 shrink-0 rounded-2xl sm:w-28" />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate font-semibold text-[16px]">{o.title}</span>
        <span className="block truncate text-muted-foreground text-sm">{chips.join(" · ")}</span>
        {(badges.length > 0 || o.summary) && (
          <span className="flex min-w-0 items-center gap-1.5">
            {badges.map((b) => (
              <Badge key={b.kind} badge={b} on={tone} />
            ))}
            {badges.length === 0 && o.summary && <span className="truncate text-muted-foreground text-xs">{o.summary}</span>}
          </span>
        )}
      </span>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414]">
        <IconChevronRight className="size-4" />
      </span>
    </CardLink>
  );
}
