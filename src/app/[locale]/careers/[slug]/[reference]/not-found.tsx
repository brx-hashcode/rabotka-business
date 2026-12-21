"use client";

import { useParams } from "next/navigation";

import { CareersShell } from "#/features/careers/components/careers-shell";
import { OfferClosed } from "#/features/careers/components/offer-closed";

/**
 * An offer (or its form) that is closed or never existed: still a 404 for
 * search engines, but the company's open offers for the person, not the
 * site's generic page.
 */
export default function OfferNotFound() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <CareersShell>
      <OfferClosed slug={slug} />
    </CareersShell>
  );
}
