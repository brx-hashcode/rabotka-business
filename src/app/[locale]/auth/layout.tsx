import { NextIntlClientProvider } from "next-intl";

import { allClientMessages } from "#/i18n/client-messages";

/** Sign-in and sign-up: the sign-up wizard reaches into the space's copy (offers, organisation). */
export default async function AuthLayout({ children }: LayoutProps<"/[locale]/auth">) {
  return <NextIntlClientProvider messages={await allClientMessages()}>{children}</NextIntlClientProvider>;
}
