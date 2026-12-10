"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { IconArrowLeft, IconArrowRight, IconExternalLink } from "@tabler/icons-react";

import { Bone } from "#/components/page-skeletons";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { getCareersOffer, type CareersCompany, type CareersOfferSummary } from "#/lib/api/careers-controller";
import { offerPay } from "../../offer-facts";
import { offerPlace } from "../careers-shell";
import { DescriptionText } from "../description-text";
import { OfferCover } from "../offer-cover";

/** The same query as the offer's own page: what one loaded, the other has. */
export const careersOfferQuery = (slug: string, reference: string) => ({
  queryKey: ["careers", slug, reference],
  queryFn: () => getCareersOffer(slug, reference),
  retry: false,
  staleTime: 60_000,
});

/**
 * An offer read inside the business's own site, in place of the list: the
 * frame is as tall as its content, so a panel over it would open wherever
 * the frame's top is. « Postuler » goes on to the form in a new tab.
 */
export function EmbedOfferPreview({
  slug,
  summary,
  company,
  onBack,
}: Readonly<{ slug: string; summary: CareersOfferSummary; company: CareersCompany; onBack: () => void }>) {
  const t = useTranslations("careers.embed");
  const tc = useTranslations("careers");
  const labels = useTranslations("labels");
  const locale = useLocale() as Locale;
  const query = useQuery(careersOfferQuery(slug, summary.reference));
  const offer = query.data?.offer;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onBack();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onBack]);

  const base = `/careers/${encodeURIComponent(company.slug)}/${encodeURIComponent(summary.reference)}`;
  const o = offer ?? summary;
  const chips = [
    offerPlace(o, tc("place.remote")),
    labels(`employmentType.${o.employmentType}`),
    offerPay(o, locale, (flow) => labels(`paymentSuffix.${flow}`)),
    o.closesAt
      ? t("until", { date: new Date(o.closesAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }) })
      : null,
  ].filter((c): c is string => Boolean(c));

  return (
    <article className="overflow-hidden rounded-3xl bg-page">
      <div className="relative">
        <OfferCover offer={o} company={company} className="aspect-[21/9] max-h-72 w-full" />
        <button
          type="button"
          onClick={onBack}
          className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-card/95 py-2 pr-4 pl-3 font-medium text-sm transition-colors hover:bg-card"
        >
          <IconArrowLeft className="size-4" />
          {t("back")}
        </button>
      </div>
      <div className="space-y-6 p-5 sm:p-8">
        <header className="space-y-3">
          <h2 ref={heading} tabIndex={-1} className="font-display font-semibold text-2xl leading-tight outline-none">
            {o.title}
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <li key={c} className="rounded-full bg-card px-3 py-1 font-medium text-sm">
                {c}
              </li>
            ))}
          </ul>
        </header>

        {query.isError ? (
          <div className="space-y-1 rounded-2xl bg-card p-5">
            <p className="font-semibold">{tc("closed.title")}</p>
            <p className="text-muted-foreground text-sm">{tc("closed.hint")}</p>
          </div>
        ) : offer ? (
          <DescriptionText text={offer.description} className="text-[15px]" />
        ) : (
          <div className="space-y-2.5" aria-hidden>
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-11/12" />
            <Bone className="h-4 w-4/5" />
            <Bone className="h-4 w-2/3" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {!query.isError && (
            <a
              href={`${base}/apply?source=site`}
              target="_blank"
              rel="noopener"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white transition-opacity hover:opacity-90"
            >
              {t("apply")}
              <IconArrowRight className="size-5" />
              <span className="sr-only">{t("newTab")}</span>
            </a>
          )}
          <a
            href={`${base}?source=site`}
            target="_blank"
            rel="noopener"
            className="inline-flex h-12 items-center gap-2 rounded-full px-4 font-medium text-sm hover:bg-card"
          >
            {t("viewOffer")}
            <IconExternalLink className="size-4" />
            <span className="sr-only">{t("newTab")}</span>
          </a>
        </div>
      </div>
    </article>
  );
}
