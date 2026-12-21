import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Providers } from "#/app/providers";
import { SessionReplay } from "#/components/session-replay";
import { clientMessages } from "#/i18n/client-messages";
import { isLocale, LOCALES, OG_LOCALE } from "#/i18n/config";
import { SITE_ORIGIN } from "#/lib/seo/indexed-host";
import "../globals.css";
import { gilroy, manrope } from "../fonts";

const TITLE = "Rabotka Business";

/**
 * Social previews need absolute image URLs: the production address. Develop
 * and previews serve the same pages, kept out of search engines by the
 * proxy's X-Robots-Tag (src/proxy.ts), never by reading the request here: a
 * layout that reads the request makes every page render per visit.
 */
export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "pages.site" });
  const DESCRIPTION = t("description");

  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: TITLE,
    description: DESCRIPTION,
    applicationName: "Rabotka Business",
    manifest: "/manifest.json",
    // Added to an iPhone home screen, open full screen like an app, under the
    // install icon (src/app/apple-icon.png, from public/rabotka-app-icon.jpg).
    // default: iOS's own bar, with a dark clock on white. black-translucent
    // forces a white clock, unreadable on the white chrome.
    appleWebApp: {
      capable: true,
      title: "Rabotka Business",
      statusBarStyle: "default",
    },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Rabotka",
      locale: OG_LOCALE[locale],
      title: t("shareTitle"),
      description: DESCRIPTION,
    },
    twitter: {
      card: "summary_large_image",
      title: t("shareTitle"),
      description: DESCRIPTION,
    },
    // Keep Chrome from machine-translating the page: its <font> wrappers break
    // React's DOM reconciliation (see rabotka-admin index.html).
    other: { google: "notranslate" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#cbffa5" },
    { media: "(prefers-color-scheme: dark)", color: "#060606" },
  ],
  // Lets env(safe-area-inset-top) report the status bar's height.
  viewportFit: "cover",
};

/** Both languages are built ahead; any other first segment is not a page. */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

/**
 * Every page sits under [locale]: src/proxy.ts decides the language (the URL
 * on the public site, the visitor's choice elsewhere) and rewrites to it, so
 * the language is part of the route and the public pages can be built ahead
 * instead of rendered per visit. Visitors never see the segment.
 *
 * `modal` is the parallel-route slot that renders a candidate as a dialog
 * when reached by a link from inside the app (@modal).
 */
export default async function RootLayout({ children, modal, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  // The few namespaces every page reads; each part of the site adds its own
  // (src/i18n/client-messages.ts).
  const messages = await clientMessages([]);

  return (
    // The document background is the browser chrome's colour: Safari (iOS 26+)
    // tints its bars with it, ignoring theme-color, and overscroll shows it
    // too. The grey page colour lives on the wrapper below.
    <html lang={locale} translate="no" className={`${manrope.variable} ${gilroy.variable} bg-chrome`} data-scroll-behavior="smooth" suppressHydrationWarning>
      {/* Extensions such as Grammarly add attributes to <body> before React
          hydrates; only this element's own attributes are exempt. */}
      <body className="min-h-svh bg-chrome antialiased" suppressHydrationWarning>
        {/* Behind the iPhone status bar in the installed app (zero tall
            anywhere else), fixed so scrolled content never slides under the
            clock. The wrapper below starts beneath it. */}
        <div
          aria-hidden
          className="fixed inset-x-0 top-0 z-50 h-[env(safe-area-inset-top)] bg-chrome"
        />
        <div className="min-h-svh bg-page pt-[env(safe-area-inset-top)]">
          {/* The request's language and messages, for client components. */}
          <NextIntlClientProvider messages={messages}>
            <Providers>
              {children}
              {modal}
            </Providers>
          </NextIntlClientProvider>
        </div>
        <SessionReplay />
      </body>
    </html>
  );
}
