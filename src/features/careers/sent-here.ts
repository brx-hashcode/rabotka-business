/**
 * « Candidature envoyée », remembered in this browser tab only.
 *
 * It used to live in the address (`?envoyee=true`): a candidate who copied
 * the link after applying and sent it on made the next person land on the
 * confirmation, told their application was received when nothing had been
 * sent. The tab's own storage still covers a refresh or « back », and is
 * never shared with the link.
 */

/** The address parameter the confirmation used to live in: removed on sight. */
export const LEGACY_SENT_PARAM = "envoyee";

type Store = Pick<Storage, "getItem" | "setItem">;

const key = (slug: string, reference: string) => `careers-sent:${slug}:${reference}`;

/** The tab's storage, or null where the browser refuses it (private mode, SSR). */
export function tabStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Whether this tab sent an application to this offer. */
export function wasSentHere(store: Store | null, slug: string, reference: string): boolean {
  try {
    return store?.getItem(key(slug, reference)) === "1";
  } catch {
    return false;
  }
}

/** This tab sent an application to this offer. */
export function markSentHere(store: Store | null, slug: string, reference: string): void {
  try {
    store?.setItem(key(slug, reference), "1");
  } catch {
    // Full or refused: the confirmation still shows until the page is left.
  }
}
