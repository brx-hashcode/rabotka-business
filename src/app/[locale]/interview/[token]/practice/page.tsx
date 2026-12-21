import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { PracticePage } from "#/features/interviews/practice/practice-page";
import { isLocale } from "#/i18n/config";
import { MESSAGES } from "#/i18n/messages";
import { interviewLanguageServer } from "#/lib/api/careers-server";

type Params = { params: Promise<{ token: string }>; searchParams: Promise<{ session?: string | string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const language = await interviewLanguageServer(token);
  const locale = isLocale(language) ? language : await getLocale();
  return {
    title: MESSAGES[locale].interviewPractice.metaTitle,
    robots: { index: false, follow: false },
    // The address is the candidate's key: never sent on to another site.
    referrer: "no-referrer",
  };
}

/**
 * « S'entraîner à l'entretien », from the invitation's private link.
 * `?session=` opens one session: under way, it resumes; done, its debrief.
 */
export default async function Page({ params, searchParams }: Params) {
  const { token } = await params;
  const { session } = await searchParams;
  return <PracticePage token={token} initialSession={typeof session === "string" ? session : null} />;
}
