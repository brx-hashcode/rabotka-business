import { headers } from "next/headers";
import { locale as routeLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";

import { DEFAULT_LOCALE, isLocale, LOCALE_HEADER } from "./config";
import { MESSAGES } from "./messages";

/**
 * The request's language: the page's [locale] segment, which src/proxy.ts
 * rewrites every page to (reading it keeps a page buildable ahead). Route
 * handlers have no route language: there, the header the proxy sets (it
 * always overwrites it, so a client cannot choose it by sending one).
 */
export default getRequestConfig(async ({ locale: asked }) => {
  const locale = isLocale(asked) ? asked : await requestLocale();
  return { locale, messages: MESSAGES[locale] };
});

async function requestLocale() {
  try {
    const value = await routeLocale();
    if (isLocale(value)) return value;
  } catch {
    // A route handler: root params are not available there.
  }
  const value = (await headers()).get(LOCALE_HEADER);
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
