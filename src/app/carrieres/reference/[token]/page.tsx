import type { Metadata } from "next";

import { OfferLanguage } from "#/features/careers/components/offer-language";
import { RefereePage } from "#/features/careers/components/referee-page";
import { refereeServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const view = await refereeServer(token);
  return {
    title: view?.language === "en" ? "Reference" : "Référence",
    robots: { index: false, follow: false },
    // The address is the referee's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

/** A referee's form, from the e-mail sent when the candidate named them; in the offer's language. */
export default async function Page({ params }: Params) {
  const { token } = await params;
  const view = await refereeServer(token);
  return (
    <OfferLanguage language={view?.language}>
      <RefereePage token={token} initial={view} />
    </OfferLanguage>
  );
}
