import { NextIntlClientProvider } from "next-intl";

import { LandingFooter } from "#/features/landing/components/landing-footer";
import { LandingHeader } from "#/features/landing/components/landing-header";
import { clientMessages } from "#/i18n/client-messages";
import { businessCountriesServer, supportContactServer } from "#/lib/api/catalog-server";

/**
 * What the site's client components read: its buttons and forms, and the
 * parts of its long copy the header menu, the footer and the feature tabs
 * (with their mock-ups) show, and the few space keys those reuse. The rest of siteCopy (feature pages, FAQ,
 * guides' bodies) is rendered on the server and never sent.
 */
const SITE_NAMESPACES = [
  "site",
  "siteCopy.features",
  "siteCopy.featureGroups",
  "siteCopy.resourceLinks",
  "siteCopy.companyLinks",
  "siteCopy.solutions",
  "siteCopy.guides",
  "siteCopy.mockups",
  // The mock-ups draw the space's own score ring, chips and bars, and the
  // demo form reuses the sign-up form's fields.
  "cv.outOf100",
  "labels.verdict",
  "labels.notShown",
  "signUp.form",
];

/**
 * The site's pages are built ahead, when the backend is out of reach (the
 * image's build has no BACKEND_URL: the countries fall back to the known
 * list, partners to none). Rebuilt in the background at most this often, so
 * the backend's own lists show soon after a deploy and a newly opened
 * country within the hour.
 */
export const revalidate = 3600;

/** The public site's frame: the same header and footer on every page. */
export default async function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  const [countries, contact, messages] = await Promise.all([
    businessCountriesServer(),
    supportContactServer(),
    clientMessages(SITE_NAMESPACES),
  ]);
  return (
    <NextIntlClientProvider messages={messages}>
      <div className="sticky top-0 z-40">
        <LandingHeader />
      </div>
      <main>{children}</main>
      <LandingFooter countries={countries} contact={contact} />
    </NextIntlClientProvider>
  );
}
