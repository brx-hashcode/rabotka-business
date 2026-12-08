"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { IconBell, IconBriefcase, IconChevronRight, IconExternalLink } from "@tabler/icons-react";

import { EMPLOYMENT_LABEL } from "#/features/offers/offer-labels";
import { getCareersCompany, type CareersCompany, type CareersOfferSummary } from "#/lib/api/careers-controller";
import { CareersShell, offerPlace } from "./careers-shell";
import { CompanyHero, websiteHref } from "./company-hero";
import { CompanyPageSkeleton } from "./company-page-skeleton";
import { JobAlertDialog } from "./job-alert-dialog";
import { PhotoBento } from "./photo-bento";

/** A business and its open offers, for someone who is not on Rabotka. */
export function CompanyPage({
  slug,
  initial,
  openAlert = false,
}: Readonly<{
  slug: string;
  initial?: { company: CareersCompany; offers: CareersOfferSummary[] };
  /** `?alertes=1`: from the widget's « Recevoir les nouvelles offres ». */
  openAlert?: boolean;
}>) {
  const t = useTranslations("careers.alert");
  const [alertOpen, setAlertOpen] = useState(openAlert);
  const query = useQuery({
    queryKey: ["careers", slug],
    queryFn: () => getCareersCompany(slug),
    retry: false,
    // What the server read: shown at once, read again in the background a minute later.
    initialData: initial,
    staleTime: 60_000,
  });
  const page = query.data;

  return (
    <CareersShell>
      {query.isLoading ? (
        <CompanyPageSkeleton />
      ) : !page ? (
        <section className="space-y-2 rounded-3xl bg-card p-6 text-center sm:p-8">
          <h1 className="font-semibold text-lg">Page introuvable</h1>
          <p className="text-muted-foreground text-sm">Ce lien n&apos;est plus valable.</p>
        </section>
      ) : (
        <>
          <CompanyHero
            company={page.company}
            actions={
              <>
                <a
                  href="#offres"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 font-medium text-sm text-white max-sm:h-11"
                >
                  <IconBriefcase className="size-4" />
                  {page.offers.length > 0
                    ? `Voir ${page.offers.length > 1 ? `les ${page.offers.length} offres` : "l'offre"}`
                    : "Offres"}
                </a>
                {websiteHref(page.company.website) && (
                  <a
                    href={websiteHref(page.company.website)!}
                    target="_blank"
                    rel="noreferrer nofollow"
                    title="Site web"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-5 font-medium text-sm max-sm:size-11 max-sm:px-0"
                  >
                    <IconExternalLink className="size-4" />
                    {/* On a phone, an icon beside « Voir les offres »: the three on one row. */}
                    <span className="max-sm:sr-only">Site web</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setAlertOpen(true)}
                  title={t("button")}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-5 font-medium text-sm max-sm:size-11 max-sm:px-0"
                >
                  <IconBell className="size-4" />
                  <span className="max-sm:sr-only">{t("button")}</span>
                </button>
              </>
            }
          />

          {(page.company.description || !!page.company.benefits?.length) && (
            <section className="space-y-5 rounded-3xl bg-card p-6 sm:p-8">
              {page.company.description && (
                <div className="space-y-2">
                  <h2 className="font-semibold text-lg">À propos</h2>
                  <p className="whitespace-pre-line text-[15px] text-foreground/85 leading-relaxed">{page.company.description}</p>
                </div>
              )}
              {!!page.company.benefits?.length && (
                <div className="space-y-2.5">
                  <h2 className="font-semibold text-lg">Avantages</h2>
                  <ul className="flex flex-wrap gap-2">
                    {page.company.benefits.map((b) => (
                      <li key={b} className="rounded-full bg-page px-3 py-1.5 font-medium text-sm">
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section id="offres" className="scroll-mt-6 space-y-3">
            <h2 className="px-2 font-semibold text-lg">
              {page.offers.length === 0
                ? "Aucune offre ouverte pour le moment."
                : `${page.offers.length} offre${page.offers.length > 1 ? "s" : ""} ouverte${page.offers.length > 1 ? "s" : ""}`}
            </h2>
            {page.offers.length === 0 && (
              <button
                type="button"
                onClick={() => setAlertOpen(true)}
                className="flex w-full items-center gap-3 rounded-3xl bg-card px-6 py-5 text-left transition-colors hover:bg-card/70"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414]">
                  <IconBell className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[17px]">{t("button")}</span>
                  <span className="block text-muted-foreground text-sm">{t("noOffersHint")}</span>
                </span>
              </button>
            )}
            {page.offers.length > 0 && (
              <ul className="space-y-3">
                {page.offers.map((o) => (
                  <li key={o.reference}>
                    <Link
                      href={`/carrieres/${slug}/${o.reference}`}
                      className="flex items-center gap-3 rounded-3xl bg-card px-6 py-5 transition-colors hover:bg-card/70"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-[17px]">{o.title}</span>
                        <span className="block truncate text-muted-foreground text-sm">
                          {[offerPlace(o), EMPLOYMENT_LABEL[o.employmentType]].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[#0f2414]">
                        <IconChevronRight className="size-5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!!page.company.photos?.length && (
            <section className="space-y-3 rounded-3xl bg-card p-6 sm:p-8">
              <h2 className="font-semibold text-lg">La vie chez {page.company.name}</h2>
              <PhotoBento photos={page.company.photos} title={`La vie chez ${page.company.name}`} />
            </section>
          )}

          <JobAlertDialog slug={page.company.slug} company={page.company.name} open={alertOpen} onOpenChange={setAlertOpen} />
        </>
      )}
    </CareersShell>
  );
}
