import { useTranslations } from "next-intl";

import type { CareersCompany } from "#/lib/api/careers-controller";
import { CompanyLogo } from "../careers-shell";

/** `data-header="1"`: who is hiring, above the offers, for a page that doesn't say it already. */
export function EmbedHeader({ company, count, href }: Readonly<{ company: CareersCompany; count: number; href: string }>) {
  const t = useTranslations("careers.embed");
  return (
    <header className="overflow-hidden rounded-3xl bg-page">
      {company.coverUrl ? (
        <div className="relative aspect-[4/1] min-h-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={company.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
        </div>
      ) : (
        <div className="h-16 bg-brand-lime" />
      )}
      <div className="flex items-end gap-4 px-5 pb-5">
        <div className="-mt-8 rounded-2xl bg-page p-1">
          <CompanyLogo company={company} />
        </div>
        <div className="min-w-0 flex-1 pt-3">
          <a href={href} target="_blank" rel="noopener" className="block truncate font-display font-semibold text-xl hover:underline">
            {company.name}
          </a>
          <p className="truncate text-muted-foreground text-sm">
            {[company.categoryLabel, company.city, t("openOffers", { count })].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
    </header>
  );
}
