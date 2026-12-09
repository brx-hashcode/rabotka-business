import { redirect } from "next/navigation";

/**
 * `/espace/candidatures/:id?offre=`: the address e-mails sent before
 * 2026-12-09 carry (a test handed in, a reference answered, an offer letter
 * answered). The candidature opens on its offer, like the bell's links
 * (notification-bell.tsx `espaceLink`); without the offer, Candidatures
 * finds it.
 */
export default async function Page({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ offre?: string | string[] }> }>) {
  const { id } = await params;
  const { offre } = await searchParams;
  const offerId = Array.isArray(offre) ? offre[0] : offre;
  const candidature = encodeURIComponent(id);
  redirect(
    offerId
      ? `/espace/offres/${encodeURIComponent(offerId)}?candidature=${candidature}`
      : `/espace/candidatures?candidature=${candidature}`,
  );
}
