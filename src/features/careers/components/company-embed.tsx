"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { IconBell, IconChevronRight } from "@tabler/icons-react";

import { EMPLOYMENT_LABEL } from "#/features/offers/offer-labels";
import { getCareersCompany, type CareersCompany, type CareersOfferSummary } from "#/lib/api/careers-controller";
import { EMBED_HEIGHT_MESSAGE, type EmbedTheme } from "../embed";
import { offerPlace } from "./careers-shell";

/**
 * A business's open offers inside its own website (public/embed.js puts this
 * page in an iframe): a light list with no header, every link in a new tab,
 * and its height told to the host page so the frame never scrolls.
 */
export function CompanyEmbed({
  slug,
  initial,
  theme,
}: Readonly<{ slug: string; initial?: { company: CareersCompany; offers: CareersOfferSummary[] }; theme: EmbedTheme }>) {
  const t = useTranslations("careers.embed");
  const tc = useTranslations("careers");
  const ref = useRef<HTMLDivElement>(null);
  const query = useQuery({
    queryKey: ["careers", slug],
    queryFn: () => getCareersCompany(slug),
    retry: false,
    initialData: initial,
    staleTime: 60_000,
  });
  const page = query.data;

  // The host site's colours, not the visitor's Rabotka theme: the theme the
  // snippet asked for, and no page background behind the list.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    root.style.background = "transparent";
    document.body.style.background = "transparent";
  }, [theme]);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.parent === window) return;
    const tell = () =>
      window.parent.postMessage({ type: EMBED_HEIGHT_MESSAGE, slug, height: Math.ceil(el.getBoundingClientRect().height) }, "*");
    tell();
    const observer = new ResizeObserver(tell);
    observer.observe(el);
    return () => observer.disconnect();
  }, [slug]);

  const base = `/carrieres/${encodeURIComponent(page?.company.slug ?? slug)}`;
  return (
    <div ref={ref} className="space-y-2 p-1 font-sans text-foreground">
      {query.isLoading ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[68px] animate-pulse rounded-2xl bg-page" />
          ))}
        </div>
      ) : !page ? (
        <p className="rounded-2xl bg-page px-5 py-4 text-muted-foreground text-sm">{t("notFound")}</p>
      ) : (
        <>
          <p className="px-1 font-medium text-muted-foreground text-sm">{t("openOffers", { count: page.offers.length })}</p>
          {page.offers.length > 0 && (
            <ul className="space-y-2">
              {page.offers.map((o) => (
                <li key={o.reference}>
                  <a
                    href={`${base}/${encodeURIComponent(o.reference)}?source=site`}
                    target="_blank"
                    rel="noopener"
                    className="flex items-center gap-3 rounded-2xl bg-page px-5 py-3.5 transition-colors hover:bg-page/70"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[15px]">{o.title}</span>
                      <span className="block truncate text-muted-foreground text-sm">
                        {[offerPlace(o), EMPLOYMENT_LABEL[o.employmentType]].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 pt-1">
            <a
              href={`${base}?alertes=1`}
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
