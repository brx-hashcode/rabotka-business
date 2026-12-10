import type { EmploymentType } from "#/lib/api/offer-controller";
import type { CareersOfferSummary } from "#/lib/api/careers-controller";

/** Search and filters show only above this many offers: a short list needs none. */
export const FILTERS_FROM = 5;

/** The place filter's value for remote offers. */
export const REMOTE = "remote";

export type OfferFilters = { q: string; type: EmploymentType | null; place: string | null };

export const NO_FILTERS: OfferFilters = { q: "", type: null, place: null };

type Filterable = Pick<CareersOfferSummary, "title" | "summary" | "city" | "isRemote" | "employmentType" | "category">;

/** Lower case, no accents: « Développeur » is found as « developpeur ». */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/** Where an offer is, as the place filter knows it: a city, or remote. */
const placeOf = (o: Pick<CareersOfferSummary, "isRemote" | "city">) => (o.isRemote ? REMOTE : o.city?.trim() || null);

/**
 * The choices each filter offers, most frequent first. A filter that would
 * offer one choice only is left out: it would filter nothing.
 */
export function filterChoices(offers: Filterable[]): { types: EmploymentType[]; places: string[] } {
  const rank = <T>(values: (T | null)[]) => {
    const counts = new Map<T, number>();
    for (const v of values) if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
    return sorted.length > 1 ? sorted : [];
  };
  return { types: rank(offers.map((o) => o.employmentType)), places: rank(offers.map(placeOf)) };
}

/** The offers that match the search and both filters. */
export function filterOffers<T extends Filterable>(offers: T[], f: OfferFilters): T[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  return offers.filter((o) => {
    if (f.type && o.employmentType !== f.type) return false;
    if (f.place && placeOf(o) !== f.place) return false;
    if (!words.length) return true;
    const text = fold([o.title, o.summary, o.city, o.category?.name].filter(Boolean).join(" "));
    return words.every((w) => text.includes(w));
  });
}

export const isFiltered = (f: OfferFilters) => Boolean(f.q.trim() || f.type || f.place);
