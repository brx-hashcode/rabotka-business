import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { InvitationPage } from "#/features/interviews/components/invitation-page";
import { isLocale } from "#/i18n/config";
import { MESSAGES } from "#/i18n/messages";
import { interviewLanguageServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const language = await interviewLanguageServer(token);
  const locale = isLocale(language) ? language : await getLocale();
  return {
    title: MESSAGES[locale].interviewInvite.metaTitle,
    robots: { index: false, follow: false },
    // The address is the candidate's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

export default async function Page({ params }: Params) {
  const { token } = await params;
  return <InvitationPage token={token} />;
}
