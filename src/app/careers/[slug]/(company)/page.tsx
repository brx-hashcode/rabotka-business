import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { CompanyEmbed } from "#/features/careers/components/embed/company-embed";
import { CompanyPage } from "#/features/careers/components/company-page";
import { embedOptions, isEmbed } from "#/features/careers/embed";
import { careersCompanyServer } from "#/lib/api/careers-server";
import { NOINDEX } from "#/lib/seo/indexed-host";
import { siteOrigin } from "#/lib/seo/site";

type Params = {
  params: Promise<{ slug: string }>;
  /** `embed=1` (+ `theme`, `layout`, `header`, `limit`): the list inside the business's own site; `alerts=1`: the sign-up open. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { slug } = await params;
  const page = await careersCompanyServer(slug);
  if (!page) return { title: "Offres d'emploi", robots: NOINDEX };
  // The list in another site's frame: the full page is the one to list.
  if (isEmbed((await searchParams).embed)) return { title: `Offres de ${page.company.name}`, robots: NOINDEX };
  const { indexed } = await siteOrigin();
  const title = `${page.company.name} recrute`;
  const description = `Les offres d'emploi ouvertes de ${page.company.name}${page.company.city ? ` à ${page.company.city}` : ""}. Postulez en ligne.`;
  return {
    title,
    description,
    keywords: [
      page.company.name,
      `${page.company.name} recrutement`,
      page.company.city,
      page.company.categoryLabel,
      "offres d'emploi",
      page.company.city ? `emploi ${page.company.city}` : null,
      "recrutement",
    ].filter((k): k is string => Boolean(k)),
    robots: indexed && page.company.indexable ? { index: true, follow: true } : NOINDEX,
    alternates: { canonical: `/careers/${page.company.slug}` },
    openGraph: { type: "website", siteName: "Rabotka", locale: "fr_FR", title, description, ...(page.company.logoUrl ? { images: [page.company.logoUrl] } : {}) },
  };
}

export default async function Page({ params, searchParams }: Params) {
  const { slug } = await params;
  const query = await searchParams;
  const page = await careersCompanyServer(slug);
  // In another site's frame: a short line rather than a 404 page.
  if (isEmbed(query.embed)) return <CompanyEmbed slug={slug} initial={page ?? undefined} options={embedOptions(query)} />;
  if (page === null) notFound();
  // An address from before the business was renamed: on to the current one
  // (a real 308: the page no longer streams before it is decided).
  if (page && page.company.slug !== slug) permanentRedirect(`/careers/${page.company.slug}${query.alerts === "1" ? "?alerts=1" : ""}`);
  // Already read for the metadata (cached): the page starts from it instead of loading it again.
  return <CompanyPage slug={slug} initial={page} openAlert={query.alerts === "1"} />;
}
