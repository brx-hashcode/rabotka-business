import type { CareersOfferSummary } from "#/lib/api/careers-controller";
import { cn } from "#/lib/utils";
import { tradeIllustration } from "../trade-illustration";

/**
 * An offer's picture: its own photo, else a drawing of its métier (light or
 * dark with the page). The caller sizes the box (an aspect ratio), so nothing
 * moves while it loads.
 */
export function OfferCover({
  offer,
  className,
  priority = false,
}: Readonly<{
  offer: Pick<CareersOfferSummary, "coverUrl" | "category">;
  className?: string;
  /** The picture at the top of the page: loaded first, not when scrolled to. */
  priority?: boolean;
}>) {
  const loading = priority ? "eager" : "lazy";
  const fetchPriority = priority ? "high" : "auto";
  if (offer.coverUrl) {
    return (
      <div className={cn("relative overflow-hidden bg-page", className)}>
        {/* A photo uploaded to Rabotka's storage, any size: next/image would need every host listed. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={offer.coverUrl} alt="" loading={loading} fetchPriority={fetchPriority} decoding="async" className="absolute inset-0 size-full object-cover" />
      </div>
    );
  }
  const drawing = tradeIllustration(offer.category?.slug);
  return (
    <div aria-hidden className={cn("relative overflow-hidden bg-brand-lime/40 dark:bg-page", className)}>
      {(["light", "dark"] as const).map((theme) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={theme}
          src={drawing[theme]}
          alt=""
          loading={loading}
          draggable={false}
          className={cn(
            "absolute inset-0 size-full select-none object-contain p-[12%]",
            theme === "dark" ? "hidden dark:block" : "dark:hidden",
          )}
        />
      ))}
    </div>
  );
}
