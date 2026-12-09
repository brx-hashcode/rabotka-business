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

/** The careers API read from the server, for what search engines get in the HTML. */
async function getPublic<T>(path: string, base = "/api/v1/public/careers"): Promise<T | null | undefined> {
  const backend = process.env.BACKEND_URL;
  if (!backend) return undefined;
  // The visitor's address, so the backend's per-address limit counts them,
  // not this container serving every crawler.
  const xff = (await headers()).get("x-forwarded-for");
  try {
    const res = await fetch(new URL(`${base}${path}`, backend), {
      headers: xff ? { "x-forwarded-for": xff } : {},
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}

/** Null: there is no such open offer. Undefined: it could not be read now. */
export const careersOfferServer = cache((slug: string, reference: string) =>
  getPublic<{ company: CareersCompany; offer: CareersOffer }>(
    `/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}`,
  ),
);

/** The directory, for its HTML (it is indexed). */
export const careersCompaniesServer = cache(() =>
  getPublic<(CareersCompany & { openOffers: number })[]>(""),
);

/** « Ils recrutent avec Rabotka »: empty when none could be read. */
export const careersPartnersServer = cache(async () => (await getPublic<CareersPartner[]>("/partners")) ?? []);

export const careersCompanyServer = cache((slug: string) =>
  getPublic<{ company: CareersCompany; offers: CareersOfferSummary[] }>(`/${encodeURIComponent(slug)}`),
);

export type CareersSitemap = {
  companies: { slug: string; updatedAt: string }[];
  offers: { slug: string; reference: string; updatedAt: string }[];
};

export const careersSitemapServer = () => getPublic<CareersSitemap>("/sitemap");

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
