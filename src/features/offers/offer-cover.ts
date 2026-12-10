import { removeOfferCover, uploadOfferCover } from "#/lib/api/offer-controller";

/** « Photo de l'offre » as the form holds it: a file picked and not sent yet, or the photo it has. */
export type CoverPick = { file: File | null; url: string | null };

export const coverPick = (url: string | null = null): CoverPick => ({ file: null, url });

/** The largest photo the server takes. */
export const MAX_COVER_BYTES = 8 * 1024 * 1024;

/**
 * Sends what changed once the offer itself is saved: a new file, or the
 * photo removed. Resolves to the offer's photo now, or undefined when
 * nothing changed.
 */
export async function saveOfferCover(
  id: string,
  before: string | null,
  after: CoverPick,
  api = { upload: uploadOfferCover, remove: removeOfferCover },
): Promise<string | null | undefined> {
  if (after.file) return (await api.upload(id, after.file)).coverUrl;
  if (before && !after.url) return (await api.remove(id)).coverUrl;
  return undefined;
}
