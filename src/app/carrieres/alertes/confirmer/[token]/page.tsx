import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AlertConfirmPage } from "#/features/careers/components/alert-pages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("careers.alertConfirm");
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** « Recevoir les nouvelles offres », confirmed from the e-mail. */
export default async function Page({ params }: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token } = await params;
  return <AlertConfirmPage token={token} />;
}
