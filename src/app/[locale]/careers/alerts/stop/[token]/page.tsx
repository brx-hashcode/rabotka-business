import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AlertStopPage } from "#/features/careers/components/alert-pages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("careers.alertStop");
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** « Ne plus recevoir ces e-mails », from a digest. */
export default async function Page({ params }: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token } = await params;
  return <AlertStopPage token={token} />;
}
