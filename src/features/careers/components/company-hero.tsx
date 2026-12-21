import type { ReactNode } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { cn, getInitials } from "#/lib/utils";

export type HeroCompany = {
  name: string;
  logoUrl: string | null;
  categoryLabel: string;
  city: string | null;
  website: string | null;
  coverUrl?: string | null;
};

/** A business's website as a link to open, or null when it is not one. */
export function websiteHref(website: string | null): string | null {
  if (!website?.trim()) return null;
  const href = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  try {
    return new URL(href).host ? href : null;
  } catch {
    return null;
  }
}

/**
 * The top of a careers page, laid out like a company page on LinkedIn: a
 * low, wide cover (the brand's colours when there is none), the logo
 * overlapping its bottom edge, then the name, what it is and where, and the
 * page's actions (its website among them). `compact` is the editor's smaller
 * preview of the same.
 */
export function CompanyHero({
  company,
  actions,
  compact = false,
  heading: Heading = "h1",
}: Readonly<{ company: HeroCompany; actions?: ReactNode; compact?: boolean; heading?: "h1" | "p" }>) {
  return (
    <section className={cn("overflow-hidden bg-card", compact ? "rounded-2xl" : "rounded-3xl")}>
      <div className="relative aspect-[4/1] w-full">
        {company.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the business's own upload, any host
          <img src={company.coverUrl} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
        ) : (
          <div aria-hidden className="absolute inset-0 bg-linear-to-br from-brand-lime/80 via-whatsapp/25 to-whatsapp-dark/40" />
        )}
      </div>
      <div className={compact ? "px-4 pb-4" : "px-5 pb-6 sm:px-8 sm:pb-7"}>
        {/* From sm up, as on LinkedIn: the logo, the actions on its right under the
            cover, then the name. On a phone, one column: the logo, the name, then
            the actions on one row under it (the first one takes the room). The
            editor's compact preview keeps the logo and the actions on one row. */}
        <div
          className={cn(
            "grid",
            compact ? "grid-cols-[auto_1fr] gap-x-4" : "grid-cols-1 gap-y-3 sm:grid-cols-[auto_1fr] sm:gap-x-4 sm:gap-y-0",
          )}
        >
          <div className={cn("relative inline-flex shrink-0 justify-self-start bg-card", compact ? "-mt-8 rounded-2xl p-1" : "-mt-12 rounded-3xl p-1.5 sm:-mt-14")}>
            <Avatar className={cn("shrink-0", compact ? "size-16 rounded-xl" : "size-24 rounded-[1.1rem] sm:size-28 sm:rounded-[1.3rem]")}>
              {company.logoUrl && <AvatarImage src={company.logoUrl} alt="" className="bg-card object-contain" />}
              <AvatarFallback
                className={cn(
                  "bg-brand-lime font-semibold text-[#0f2414]",
                  compact ? "rounded-xl text-lg" : "rounded-[1.1rem] text-3xl sm:rounded-[1.3rem] sm:text-4xl",
                )}
              >
                {getInitials(company.name)}
              </AvatarFallback>
            </Avatar>
          </div>
          <div
            className={cn(
              "col-span-full",
              compact ? "row-start-2 mt-2 space-y-0.5" : "space-y-1 sm:row-start-2 sm:mt-3",
            )}
          >
            <Heading className={cn("font-semibold tracking-tight", compact ? "text-lg" : "text-2xl sm:text-3xl")}>
              {company.name}
            </Heading>
            <p className={cn("text-muted-foreground", compact ? "text-xs" : "text-[15px]")}>
              {[company.categoryLabel, company.city].filter(Boolean).join(" · ")}
            </p>
          </div>
          {actions && (
            <div
              className={cn(
                compact
                  ? "col-start-2 row-start-1 flex flex-wrap justify-end gap-2 self-end"
                  : "mt-2 flex gap-2 *:shrink-0 *:justify-center max-sm:[&>*:first-child]:flex-1 sm:col-start-2 sm:row-start-1 sm:mt-0 sm:flex-wrap sm:justify-end sm:self-end sm:pb-1",
              )}
            >
              {actions}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
