import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IconArrowRight } from "@tabler/icons-react";
import { getLocale, getTranslations } from "next-intl/server";

import { LocalLink as Link } from "#/components/local-link";
import { CountryPills } from "#/features/landing/components/country-pills";
import { NumberedCard } from "#/features/landing/components/numbered-card";
import { DemoBlock } from "#/features/landing/components/demo-block";
import { FaqAccordion } from "#/features/landing/components/faq-accordion";
import { PageHero } from "#/features/landing/components/page-hero";
import { SectionHeading } from "#/features/landing/components/section-heading";
import { features } from "#/features/landing/content";
import { getSiteCopy } from "#/features/landing/copy";
import { countryName } from "#/features/landing/country-name";
import { FeatureMockup } from "#/features/landing/mockups/mockups";
import { SOLUTION_SLUGS, solutions } from "#/features/landing/solutions";
import type { Locale } from "#/i18n/config";
import { businessCountriesServer } from "#/lib/api/catalog-server";
import { breadcrumbLd, faqLd, jsonLd, marketingMetadata, softwareLd } from "#/lib/seo/marketing";
import { SITE_ORIGIN } from "#/lib/seo/indexed-host";

export const dynamicParams = false;

export function generateStaticParams() {
  return SOLUTION_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/recruitment-software/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = solutions(await getSiteCopy()).find((s) => s.slug === slug);
  if (!page) return {};
  return marketingMetadata({
    title: page.metaTitle,
    description: page.metaDescription,
    path: page.href,
    keywords: page.keywords,
  });
}

/**
 * A page for one search (« logiciel de recrutement pour PME », « ATS
 * Afrique »): the answer in its heading, why it fits, every feature one
 * click away, where Rabotka is open, the questions people ask, the demo.
 */
export default async function SolutionPage({ params }: PageProps<"/[locale]/recruitment-software/[slug]">) {
  const { slug } = await params;
  const [copy, countries, t, locale, { origin }] = await Promise.all([
    getSiteCopy(),
    businessCountriesServer(),
    getTranslations("site.pages.solution"),
    getLocale() as Promise<Locale>,
    // Built ahead: the production address (src/lib/seo/indexed-host.ts).
    { origin: SITE_ORIGIN },
  ]);
  const page = solutions(copy).find((s) => s.slug === slug);
  if (!page) notFound();
  // What the page says, as search engines read it: the product, its questions, its place.
  const structured = [
    softwareLd(origin, page.metaDescription, countries.map((c) => countryName(c, locale))),
    faqLd(page.faq),
    breadcrumbLd(origin, locale, [
      { name: "Rabotka Business", path: "/" },
      { name: page.label, path: page.href },
    ]),
  ];

  return (
    <>
      {structured.map((data) => (
        <script key={data["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />
      ))}
      <PageHero title={page.heading} text={page.intro} aside={<FeatureMockup id={page.mockup} />} />

      <section className="py-20 md:py-28">
        <div className="mx-auto w-full max-w-7xl space-y-14 px-4 sm:px-6">
          <SectionHeading kicker={page.whyKicker} title={page.whyTitle} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {page.why.map((w, n) => (
              <NumberedCard key={w.title} n={n + 1} title={w.title} text={w.text} className="bg-card" />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-card py-20 md:py-28">
        <div className="mx-auto w-full max-w-7xl space-y-14 px-4 sm:px-6">
          <SectionHeading kicker={t("featuresKicker")} title={page.featuresTitle} />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features(copy).map((f) => (
              <li key={f.slug}>
                <Link
                  href={f.href}
                  className="group flex h-full flex-col gap-3 rounded-3xl bg-page p-6 no-underline"
                >
                  <f.icon aria-hidden className="size-6 text-whatsapp-dark" />
                  <span className="font-semibold text-foreground text-lg">{f.label}</span>
                  <span className="flex-1 text-muted-foreground text-sm">{f.description}</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground text-sm">
                    {t("more")}
                    <IconArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {countries.length > 0 && (
        <section className="py-20 md:py-28">
          <div className="mx-auto w-full max-w-7xl space-y-10 px-4 sm:px-6">
            <SectionHeading kicker={t("countriesKicker")} title={t("countriesTitle", { count: countries.length })} />
            <CountryPills countries={countries} locale={locale} />
          </div>
        </section>
      )}

      <FaqAccordion items={page.faq} />
      <DemoBlock />
    </>
  );
}
