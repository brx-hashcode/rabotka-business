import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";

import { isLocale, type Locale } from "#/i18n/config";
import { MESSAGES } from "#/i18n/messages";
import { pickMessages } from "#/i18n/pick-messages";

/** The namespaces the offer and apply pages use (and the shared bits they render). */
const PAGE_NAMESPACES = ["careers", "common", "labels", "ui"];

/**
 * One offer's pages speak the offer's language, not the visitor's: an offer
 * written in English got « Postuler à cette offre » under English text. The
 * candidate reads the offer, so its buttons and form follow it. Other
 * candidate pages (an interview invitation) do the same with their own
 * `namespaces`: a namespace, or one part of it (`subscription.pay`).
 *
 * Unknown language (an older backend, the offer not read): the request's own,
 * as the rest of the site.
 */
export function OfferLanguage({
  language,
  namespaces = PAGE_NAMESPACES,
  children,
}: Readonly<{ language: string | undefined; namespaces?: readonly string[]; children: ReactNode }>) {
  if (!isLocale(language)) return <>{children}</>;
  const locale: Locale = language;
  // Only what these pages read: the root layout already sends the whole site's
  // copy in the visitor's language, and a second full set doubled the page.
  const messages = pickMessages(MESSAGES[locale], namespaces);
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div lang={locale}>{children}</div>
    </NextIntlClientProvider>
  );
}
