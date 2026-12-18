import { appConfig } from "#/config";
import { BusinessBaseController } from "./base-controller";

/** A worker as an employer sees them (RecommendedWorker in rabotka-backend). */
export type Candidate = {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  reliabilityScore: number | null;
  ratingAvg: number | null;
  ratingCount: number;
  categoryName: string | null;
  categoryNames: string[];
  description: string | null;
  /** Often a home: never shown (reaching a worker is what a contact unlock sells). */
  address: string | null;
  isVerified: boolean;
  /** Pasted a LinkedIn profile. The link itself comes with an application only. */
  hasLinkedin?: boolean;
  completedMissions: number;
  portfolioSlug: string | null;
  matchScore: number | null;
  /** ISO alpha-2; null when the worker gave none. */
  countryCode: string | null;
  countryName: string | null;
};

/**
 * The CV a candidate added to their profile (« Mon CV »). It has their phone
 * and e-mail on it: it opens once the contact is obtained or one of their
 * applications retained, and for an applicant while a plan runs.
 */
export type CandidateCv = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  available: boolean;
};

/**
 * A page of « Trouver des profils ». Ranked by the backend: profiles with
 * every word of the search first (`match: "exact"`), then close ones (some of
 * the words, or near in meaning). `match`, `closeOnly` and `widen` are absent
 * when the backend searched without its search engine: everything is exact.
 */
export type CandidateSearchResult = {
  items: (Candidate & { match?: "exact" | "close" })[];
  total: number;
  /** Profiles, but none with every word. */
  closeOnly?: boolean;
  /** When nothing has every word: how many would, searched wider. */
  widen?: {
    otherCountries: number;
    words: { q: string; count: number }[];
  } | null;
};

export type CandidateFilters = {
  q?: string;
  categoryId?: string;
  city?: string;
  minReliability?: number;
  minRating?: number;
  /**
   * Where to look: another country's code, or `"all"`. Unset, the backend
   * searches the business's own country.
   */
  country?: string;
};

/** The search's `country` filter: every country. */
export const ALL_COUNTRIES = "all";

/** A search's country filter as the backend reads it (`countries=` / `allCountries=`). */
export function countryParams(country: string | null | undefined): URLSearchParams {
  const params = new URLSearchParams();
  if (country === ALL_COUNTRIES) params.set("allCountries", "true");
  else if (country) params.set("countries", country);
  return params;
}

/** A worker's public portfolio (`GET public/workers/:slug`): no contact field. */
export type CandidatePortfolio = {
  slug: string;
  /** « Ville, Pays » — never a street address. */
  location: string | null;
  completedMissionsCount: number;
  portfolio: {
    id: string;
    description: string | null;
    createdAt: string;
    images: { id: string; imageUrl: string; position: number }[];
  }[];
};

/**
 * The employer's worker search and worker detail — the same endpoints as the
 * client app's « Recherche ». For a business, its plan must include the
 * preselection (403 otherwise).
 */
class CandidateController extends BusinessBaseController {
  search(q: string, pageSize = 8): Promise<{ items: Candidate[]; total: number }> {
    const params = new URLSearchParams({ q, page: "0", pageSize: String(pageSize) });
    return this.get(`/profile/worker-search?${params}`);
  }

  /** The search with its filters (all optional), a page at a time. */
  find(filters: CandidateFilters, page = 0, pageSize = 24): Promise<CandidateSearchResult> {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.q?.trim()) params.set("q", filters.q.trim());
    if (filters.categoryId) params.set("categoryId", filters.categoryId);
    if (filters.city) params.set("city", filters.city);
    if (filters.minReliability) params.set("minReliability", String(filters.minReliability));
    if (filters.minRating) params.set("minRating", String(filters.minRating));
    for (const [k, v] of countryParams(filters.country)) params.set(k, v);
    return this.get(`/profile/worker-search?${params}`);
  }

  /** Profiles ranked for this employer (its offers' trades, reliability, rating). */
  suggested(limit = 6): Promise<Candidate[]> {
    return this.get(`/profile/worker-feed?limit=${limit}`);
  }

  /** The worker (the response also carries the contact fee and wallet). */
  async detail(workerId: string): Promise<Candidate> {
    const { worker } = await this.get<{ worker: Candidate }>(
      `/profile/worker-feed/${encodeURIComponent(workerId)}`,
    );
    return worker;
  }

  /** The CV the candidate added to their profile, if any, and whether it opens yet. */
  cv(workerId: string): Promise<{ cv: CandidateCv | null }> {
    return this.get(`/business/me/candidates/${encodeURIComponent(workerId)}/cv`);
  }

  portfolio(slug: string): Promise<CandidatePortfolio> {
    return this.get(`/public/workers/${encodeURIComponent(slug)}`);
  }
}

const controller = new CandidateController();

/** The candidate's Rabotka CV (PDF, without contact details). */
export function candidateResumeUrl(workerId: string): string {
  return `${appConfig.apiUrl}/business/me/candidates/${encodeURIComponent(workerId)}/resume`;
}

/** That CV's file, for the preview panel. */
export function candidateCvUrl(workerId: string): string {
  return `${appConfig.apiUrl}/business/me/candidates/${encodeURIComponent(workerId)}/cv/file`;
}

export const getCandidateCv = controller.cv.bind(controller);
export const searchCandidates = controller.search.bind(controller);
export const getCandidate = controller.detail.bind(controller);
export const findCandidates = controller.find.bind(controller);
export const getSuggestedCandidates = controller.suggested.bind(controller);
export const getCandidatePortfolio = controller.portfolio.bind(controller);
