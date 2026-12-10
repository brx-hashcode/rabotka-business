import type { Metadata } from "next";

import { OfferLanguage } from "#/features/careers/components/offer-language";
import { TestPage } from "#/features/careers/components/test-page";
import { candidateTestServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const view = await candidateTestServer(token);
  return {
    title: view?.language === "en" ? "Practical test" : "Test pratique",
    robots: { index: false, follow: false },
    // The address is the candidate's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

/** « Test pratique », from the candidate's status page; in the offer's language. */
export default async function Page({ params }: Params) {
  const { token } = await params;
  const view = await candidateTestServer(token);
  return (
    <OfferLanguage language={view?.language}>
      <TestPage token={token} initial={view} />
    </OfferLanguage>
  );
}
