import { IconBriefcase } from "@tabler/icons-react";

import type { CareersCompany, CareersOfferSummary } from "#/lib/api/careers-controller";
import { cn } from "#/lib/utils";
import { CompanyLogo } from "./careers-shell";

/**
 * An offer's picture: its own photo, else the company's cover, else a lime
 * tile with its métier and the company's logo. The caller sizes the box
 * (an aspect ratio), so nothing moves while the photo loads.
 */
export function OfferCover({
  offer,
  company,
  className,
  compact = false,
}: Readonly<{
  offer: Pick<CareersOfferSummary, "coverUrl" | "category">;
  company: Pick<CareersCompany, "name" | "logoUrl" | "coverUrl">;
  className?: string;
  /** A thumbnail: the tile keeps its métier, without the logo. */
  compact?: boolean;
}>) {
  const photo = offer.coverUrl || company.coverUrl;
  if (photo) {
    return (
      <div className={cn("relative overflow-hidden bg-page", className)}>
        {/* A photo uploaded to Rabotka's storage, any size: next/image would need every host listed. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      </div>
    );
  }
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-brand-lime text-[#0f2414]", className)}>
      {offer.category?.icon ? (
        <span aria-hidden className={compact ? "text-2xl" : "text-5xl"}>
          {offer.category.icon}
        </span>
      ) : (
        <IconBriefcase aria-hidden className={compact ? "size-6" : "size-12"} stroke={1.5} />
      )}
      {!compact && (
        <span className="absolute bottom-3 left-3">
          <CompanyLogo company={company} size="sm" />
        </span>
      )}
    </div>
  );
}
