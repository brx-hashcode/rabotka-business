"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IconBell } from "@tabler/icons-react";

import { getCareersCompany, type CareersCompany, type CareersOfferSummary } from "#/lib/api/careers-controller";
import type { EmbedOptions } from "../../embed";
import { FILTERS_FROM, NO_FILTERS, filterChoices, filterOffers, isFiltered, type OfferFilters } from "../../offer-filters";
import { OfferRow, OfferTile } from "../offer-tiles";
import { EmbedFilters } from "./embed-filters";
import { EmbedHeader } from "./embed-header";
import { EmbedOfferPreview, careersOfferQuery } from "./embed-offer-preview";
import { useFrameMessages } from "./use-frame-messages";

/**
 * A business's open offers inside its own website (public/embed.js puts this
 * page in an iframe): cards or rows, search above a long list, an offer read
 * in place, and its height told to the host page so the frame never scrolls.
 */
export function CompanyEmbed({
  slug,
  initial,
  options,
}: Readonly<{ slug: string; initial?: { company: CareersCompany; offers: CareersOfferSummary[] }; options: EmbedOptions }>) {
  const t = useTranslations("careers.embed");
  const tc = useTranslations("careers");
  const ref = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["careers", slug],
    queryFn: () => getCareersCompany(slug),
    retry: false,
    initialData: initial,
    staleTime: 60_000,
  });
  const page = query.data;
  const scrollHost = useFrameMessages(ref, slug);

  const [filters, setFilters] = useState<OfferFilters>(NO_FILTERS);
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const cards = useRef(new Map<string, HTMLElement>());

  // The host site's colours, not the visitor's Rabotka theme: the theme the
  // snippet asked for, and no page background behind the list.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", options.theme === "dark");
    root.style.colorScheme = options.theme;
    root.style.background = "transparent";
    document.body.style.background = "transparent";
  }, [options.theme]);

  const offers = useMemo(() => page?.offers ?? [], [page]);
  const choices = useMemo(() => filterChoices(offers), [offers]);
  const withFilters = offers.length > FILTERS_FROM;
  const filtered = withFilters ? filterOffers(offers, filters) : offers;
  // The limit cuts the plain list only: a search looks through every offer.
  const limited = options.limit && !expanded && !isFiltered(filters) ? filtered.slice(0, options.limit) : filtered;
  const hidden = filtered.length - limited.length;
  const opened = open ? offers.find((o) => o.reference === open) : undefined;

  const openOffer = useCallback(
    (reference: string) => {
      setOpen(reference);
      scrollHost(0);
    },
    [scrollHost],
  );
  const back = useCallback(() => {
    const reference = open;
    setOpen(null);
    // Back where the visitor was, on the card they opened.
    requestAnimationFrame(() => {
      const card = reference ? cards.current.get(reference) : undefined;
      if (!card || !ref.current) return;
      scrollHost(card.getBoundingClientRect().top - ref.current.getBoundingClientRect().top);
      card.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    });
  }, [open, scrollHost]);
  const prefetch = (reference: string) => void queryClient.prefetchQuery(careersOfferQuery(slug, reference));

  const companySlug = page?.company.slug ?? slug;
  const base = `/careers/${encodeURIComponent(companySlug)}`;
  const Card = options.layout === "list" ? OfferRow : OfferTile;

  return (
    <div ref={ref} className="@container space-y-3 p-1 font-sans text-foreground">
      {query.isLoading ? (
        <div className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`animate-pulse rounded-3xl bg-page ${options.layout === "list" ? "h-24" : "h-80"}`} />
          ))}
        </div>
      ) : !page ? (
        <p className="rounded-2xl bg-page px-5 py-4 text-muted-foreground text-sm">{t("notFound")}</p>
      ) : (
        <>
          {options.header && <EmbedHeader company={page.company} count={offers.length} href={base} />}

          {opened && <EmbedOfferPreview slug={companySlug} summary={opened} company={page.company} onBack={back} />}

          {/* Kept while an offer is open: the search and the place in the list survive going back. */}
          <div hidden={Boolean(opened)} className="space-y-3">
            {!options.header && (
              <p className="px-1 font-medium text-muted-foreground text-sm">{t("openOffers", { count: offers.length })}</p>
            )}
            {withFilters && <EmbedFilters value={filters} onChange={setFilters} types={choices.types} places={choices.places} />}

            {withFilters && filtered.length === 0 ? (
              <div className="space-y-2 rounded-3xl bg-page px-5 py-6 text-center">
                <p className="text-muted-foreground text-sm">{t("noMatch")}</p>
                <button type="button" onClick={() => setFilters(NO_FILTERS)} className="font-medium text-sm underline underline-offset-2">
                  {t("clear")}
                </button>
              </div>
            ) : (
              limited.length > 0 && (
                <ul className={options.layout === "list" ? "space-y-2" : "grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3"}>
                  {limited.map((o) => (
                    <li
                      key={o.reference}
                      ref={(el) => {
                        if (el) cards.current.set(o.reference, el);
                        else cards.current.delete(o.reference);
                      }}
                    >
                      <Card
                        offer={o}
                        company={page.company}
                        href={`${base}/${encodeURIComponent(o.reference)}?source=site`}
                        external
                        onOpen={() => openOffer(o.reference)}
                        onIntent={() => prefetch(o.reference)}
                      />
                    </li>
                  ))}
                </ul>
              )
            )}

            {hidden > 0 && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="flex h-12 w-full items-center justify-center rounded-full bg-page font-semibold text-sm transition-colors hover:bg-page/70"
              >
                {t("showAll", { count: filtered.length })}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 pt-1">
            <a
              href={`${base}?alerts=1`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 font-medium text-sm hover:underline"
            >
              <IconBell className="size-4" />
              {t("alert")}
            </a>
            <span className="text-muted-foreground text-xs">{tc("shell.poweredBy")}</span>
          </div>
        </>
      )}
    </div>
  );
}
