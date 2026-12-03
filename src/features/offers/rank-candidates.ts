/** What the offer's ranking reads of a candidate, whichever way they applied. */
export type Rankable = {
  score: number | null;
  /** Requirements known to be missing; none on the previous method. */
  missing?: number;
  a: { knockedOut?: boolean; createdAt: string };
};

/** Below this a score reads « Peu adapté » (cv-bits `band`; the backend's LOW_FIT). */
export const LOW_FIT = 40;

/** Real fits first, then « Peu adapté », then those not scored yet. */
const tier = (score: number | null) => (score === null ? 2 : score < LOW_FIT ? 1 : 0);

/**
 * One order for every candidate of an offer, Rabotka or careers page, as the
 * backend ranks CV analyses (`compareFit`): those who fail an « éliminatoire »
 * last; before them the scored real fits, then « Peu adapté », then those not
 * scored yet; within each, the fewest of the offer's requirements missing,
 * the best score, the newest. The requirements come before the score only
 * within a tier: a document where nothing could be checked misses none, and
 * must not climb above a real CV that misses one.
 */
export function byFit(x: Rankable, y: Rankable): number {
  if (!!x.a.knockedOut !== !!y.a.knockedOut) return x.a.knockedOut ? 1 : -1;
  return (
    tier(x.score) - tier(y.score) ||
    (x.missing ?? 0) - (y.missing ?? 0) ||
    (y.score ?? -1) - (x.score ?? -1) ||
    y.a.createdAt.localeCompare(x.a.createdAt)
  );
}
