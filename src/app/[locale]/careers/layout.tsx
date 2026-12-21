import { NextIntlClientProvider } from "next-intl";

import { clientMessages } from "#/i18n/client-messages";

/**
 * A business's public pages for candidates. An offer and its form switch to
 * the offer's language on top of this (OfferLanguage).
 */
export default async function CareersLayout({ children }: LayoutProps<"/[locale]/careers">) {
  return <NextIntlClientProvider messages={await clientMessages(["careers", "labels"])}>{children}</NextIntlClientProvider>;
}
