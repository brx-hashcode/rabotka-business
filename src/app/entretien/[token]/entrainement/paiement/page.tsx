import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { PracticePayPage } from "#/features/interviews/practice/practice-pay-page";
import { isLocale } from "#/i18n/config";
import { MESSAGES } from "#/i18n/messages";
import { interviewLanguageServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const language = await interviewLanguageServer(token);
  const locale = isLocale(language) ? language : await getLocale();
  return {
    title: MESSAGES[locale].interviewPractice.pay.title,
    robots: { index: false, follow: false },
    // The address is the candidate's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

/** One more practice session, paid by mobile money without an account. */
export default async function Page({ params }: Params) {
  const { token } = await params;
  return <PracticePayPage token={token} />;
}
