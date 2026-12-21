import { NextIntlClientProvider } from "next-intl";

import { AppShell } from "#/features/layout/components/app-shell";
import { allClientMessages } from "#/i18n/client-messages";

/**
 * Rendered for each visit, as before the pages moved under [locale]: the
 * space's screens were never written to be built ahead (built that way, the
 * shell's HTML no longer matched what the browser drew).
 */
export const dynamic = "force-dynamic";

/**
 * The business space: sidebar, top bar, page. The sign-in page sits outside
 * this group so it can fill the screen. Its screens read every namespace.
 */
export default async function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <NextIntlClientProvider messages={await allClientMessages()}>
      <AppShell>{children}</AppShell>
    </NextIntlClientProvider>
  );
}
