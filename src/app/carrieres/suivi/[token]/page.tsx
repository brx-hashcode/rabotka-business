import type { Metadata } from "next";

import { CandidateStatusPage } from "#/features/careers/components/candidate-status-page";
import { OfferLanguage } from "#/features/careers/components/offer-language";
import { candidateStatusServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const view = await candidateStatusServer(token);
  return {
    title: view?.language === "en" ? "Application status" : "Suivi de candidature",
    robots: { index: false, follow: false },
    // The address is the candidate's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

/** « Suivre ma candidature », from each e-mail to an outside candidate; in the offer's language. */
export default async function Page({ params }: Params) {
  const { token } = await params;
  const view = await candidateStatusServer(token);
  return (
    <OfferLanguage language={view?.language}>
      <CandidateStatusPage token={token} initial={view} />
    </OfferLanguage>
  );
}
