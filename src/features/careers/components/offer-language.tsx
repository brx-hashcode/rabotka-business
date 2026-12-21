import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";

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
 * as the rest of the site, still with these namespaces (the root layout sends
 * only the shared ones).
 */
export async function OfferLanguage({
  language,
  namespaces = PAGE_NAMESPACES,
  children,
}: Readonly<{ language: string | undefined; namespaces?: readonly string[]; children: ReactNode }>) {
  const locale: Locale = isLocale(language) ? language : ((await getLocale()) as Locale);
  // Only what these pages read.
  const messages = pickMessages(MESSAGES[locale], namespaces);
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div lang={locale}>{children}</div>
    </NextIntlClientProvider>
  );
}
