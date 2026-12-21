import { redirect } from "next/navigation";

/**
 * `/app/applications/:id?job=`: one candidature, opened on its offer like the
 * bell's links (notification-bell.tsx `espaceLink`); without the offer,
 * Candidatures finds it. The e-mails' `/espace/candidatures/:id?offre=` goes
 * straight to the offer (src/lib/legacy-urls.ts).
 */
export default async function Page({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ job?: string | string[] }> }>) {
  const { id } = await params;
  const { job } = await searchParams;
  const offerId = Array.isArray(job) ? job[0] : job;
  const candidature = encodeURIComponent(id);
  redirect(
    offerId
      ? `/app/jobs/${encodeURIComponent(offerId)}?application=${candidature}`
      : `/app/applications?application=${candidature}`,
  );
}
