import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { PartnersStrip } from "#/features/careers/components/board/partners-strip";
import { AtsSection } from "#/features/landing/components/ats-section";
import { CountriesSection } from "#/features/landing/components/countries-section";
import { DemoBlock } from "#/features/landing/components/demo-block";
import { FeatureStages } from "#/features/landing/components/feature-stages";
import { InterviewsSpotlight } from "#/features/landing/components/interviews-spotlight";
import { LandingHero } from "#/features/landing/components/landing-hero";
import { AudiencesSection, FaqSection } from "#/features/landing/components/landing-sections";
import { countryList, countryName } from "#/features/landing/country-name";
import { faqShown } from "#/features/landing/content";
import { getSiteCopy } from "#/features/landing/copy";
import { productHuntVotesServer } from "#/features/landing/product-hunt-server";
import { businessCountriesServer, supportContactServer } from "#/lib/api/catalog-server";
import { careersPartnersServer } from "#/lib/api/careers-server";
import { faqLd, jsonLd, marketingMetadata, organizationLd, softwareLd } from "#/lib/seo/marketing";
import type { Locale } from "#/i18n/config";
import { SITE_ORIGIN } from "#/lib/seo/indexed-host";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site.pages.home");
  return marketingMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: "/",
    keywords: t.raw("keywords") as string[],
  });
}

/**
 * The landing: a summary that sends each visitor on — the ATS, its tools by
 * stage, where it is open, who it is for, the questions, the demo.
 * The detail lives on the other pages, never repeated here.
 */
export default async function LandingPage() {
  const [countries, { origin }, partners, t, locale, productHuntVotes, contact, copy, tCountries] = await Promise.all([
    businessCountriesServer(),
    // Built ahead: the production address (src/lib/seo/indexed-host.ts).
    { origin: SITE_ORIGIN },
    careersPartnersServer(),
    getTranslations("site.pages.seo"),
    getLocale() as Promise<Locale>,
    productHuntVotesServer(),
    supportContactServer(),
    getSiteCopy(),
    getTranslations("site.countriesFaq"),
  ]);
  // The questions the page answers, as FaqSection shows them.
  const countriesItem = { q: tCountries("q"), a: tCountries("a", { list: countryList(countries, locale) }) };
  const faq = faqShown(copy).map((item) => item ?? countriesItem);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationLd(origin, t("orgDescription"), contact)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(softwareLd(origin, t("orgDescription"), countries.map((c) => countryName(c, locale)))) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd(faq)) }} />
      <LandingHero countries={countries} productHuntVotes={productHuntVotes} />
      <PartnersStrip partners={partners} className="py-14" />
      <AtsSection />
      <FeatureStages />
      <InterviewsSpotlight />
      <CountriesSection countries={countries} />
      <AudiencesSection />
      <FaqSection countries={countries} />
      <DemoBlock />
    </>
  );
}
