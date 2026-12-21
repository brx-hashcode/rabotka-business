import { getMessages } from "next-intl/server";

import { pickMessages } from "./pick-messages";

/**
 * What every page's client components read: buttons, errors, the theme and
 * language switches, the error page. The root layout sends only these; each
 * part of the site adds its own namespaces in its layout, so a visitor of the
 * public site never downloads the business space's copy (it doubled the
 * landing page's weight).
 */
export const BASE_NAMESPACES = ["common", "ui", "pages", "layout"] as const;

/** Read on the server only (its pages render it into HTML): never sent. */
const SERVER_ONLY_NAMESPACES = new Set(["siteCopy"]);

/** The base namespaces and `extra`, for a NextIntlClientProvider. */
export async function clientMessages(extra: readonly string[]) {
  return pickMessages(await getMessages(), [...BASE_NAMESPACES, ...extra]);
}

/** Every namespace a client component can read: the business space's set. */
export async function allClientMessages() {
  const messages = await getMessages();
  return Object.fromEntries(Object.entries(messages).filter(([namespace]) => !SERVER_ONLY_NAMESPACES.has(namespace)));
}
