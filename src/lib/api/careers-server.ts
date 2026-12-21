import { cache } from "react";
import { headers } from "next/headers";

import type {
  CandidateStatusView,
  RefereeView,
  CareersCompany,
  CareersOffer,
  CareersOfferSummary,
  CareersPartner,
} from "./careers-controller";
import type { CandidateTestView } from "./practical-test-controller";
import type { PracticeState } from "./interview-practice-controller";
import type { InterviewInvitation } from "./types";

/**
 * How fresh a read must be. `live`: a candidate's own page (status, a test,
 * an invitation), read for each visit. A number: a public page every visitor
 * sees the same (an offer, a company, the directory), shared for that many
 * seconds, so a burst of visitors or crawlers costs the backend one call. A
 * closed or edited offer shows within that time.
 */
type Freshness = "live" | number;

/** What a page every visitor sees may be, at most, behind the backend. */
export const PUBLIC_PAGE_SECONDS = 60;

/** The careers API read from the server, for what search engines get in the HTML. */
async function getPublic<T>(
  path: string,
  base = "/api/v1/public/careers",
  freshness: Freshness = "live",
): Promise<T | null | undefined> {
  const backend = process.env.BACKEND_URL;
  if (!backend) return undefined;
  try {
    const res = await fetch(
      new URL(`${base}${path}`, backend),
      freshness === "live"
        ? // The visitor's address, so the backend's per-address limit
          // counts them, not this container serving every crawler.
          { headers: await forwardedFor(), cache: "no-store" }
        : // Shared by every visitor: no visitor's address (it would split
          // the cache), and the backend sees this server once per period.
          { next: { revalidate: freshness } },
    );
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}

async function forwardedFor(): Promise<Record<string, string>> {
  const xff = (await headers()).get("x-forwarded-for");
  return xff ? { "x-forwarded-for": xff } : {};
}

/** Null: there is no such open offer. Undefined: it could not be read now. */
export const careersOfferServer = cache((slug: string, reference: string) =>
  getPublic<{ company: CareersCompany; offer: CareersOffer }>(
    `/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}`,
    undefined,
    PUBLIC_PAGE_SECONDS,
  ),
);

/** The directory, for its HTML (it is indexed). */
export const careersCompaniesServer = cache(() =>
  getPublic<(CareersCompany & { openOffers: number })[]>("", undefined, PUBLIC_PAGE_SECONDS),
);

/** « Ils recrutent avec Rabotka »: empty when none could be read. */
export const careersPartnersServer = cache(async () => (await getPublic<CareersPartner[]>("/partners", undefined, PUBLIC_PAGE_SECONDS)) ?? []);

export const careersCompanyServer = cache((slug: string) =>
  getPublic<{ company: CareersCompany; offers: CareersOfferSummary[] }>(
    `/${encodeURIComponent(slug)}`,
    undefined,
    PUBLIC_PAGE_SECONDS,
  ),
);

export type CareersSitemap = {
  companies: { slug: string; updatedAt: string }[];
  offers: { slug: string; reference: string; updatedAt: string }[];
};

export const careersSitemapServer = () => getPublic<CareersSitemap>("/sitemap", undefined, PUBLIC_PAGE_SECONDS);

/** A candidate's status page: null for a link that isn't valid (or no longer). */
export const candidateStatusServer = cache((token: string) =>
  getPublic<CandidateStatusView>(`/status/${encodeURIComponent(token)}`),
);

/** A referee's page: null for a link that isn't valid. */
export const refereeServer = cache((token: string) =>
  getPublic<RefereeView>(`/${encodeURIComponent(token)}`, "/api/v1/public/references"),
);

/** A candidate's « Test pratique » page: null for a link that isn't valid, or no test. */
export const candidateTestServer = cache((token: string) =>
  getPublic<CandidateTestView>(`/status/${encodeURIComponent(token)}/test`),
);

/** An interview invitation, read from the server for its pages' language: null for a link that isn't valid. */
export const interviewInvitationServer = cache((token: string) =>
  getPublic<InterviewInvitation>(`/${encodeURIComponent(token)}`, "/api/v1/public/interviews"),
);

/**
 * The language an invitation's pages speak: the interview's (its offer's).
 * An older backend's invitation does not say it; its practice does.
 */
export const interviewLanguageServer = cache(async (token: string): Promise<string | undefined> => {
  const invitation = await interviewInvitationServer(token);
  if (invitation?.language) return invitation.language;
  if (invitation === null) return undefined;
  return (await getPublic<PracticeState>(`/${encodeURIComponent(token)}/practice`, "/api/v1/public/interviews"))?.language;
});
