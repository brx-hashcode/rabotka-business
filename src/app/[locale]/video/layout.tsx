import { NextIntlClientProvider } from "next-intl";

import { allClientMessages } from "#/i18n/client-messages";

/** A video interview, joined by a guest: the same screens as inside the space. */
export default async function VideoLayout({ children }: LayoutProps<"/[locale]/video">) {
  return <NextIntlClientProvider messages={await allClientMessages()}>{children}</NextIntlClientProvider>;
}
