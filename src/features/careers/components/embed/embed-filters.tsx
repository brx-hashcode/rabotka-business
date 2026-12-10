import { useTranslations } from "next-intl";
import { IconSearch, IconX } from "@tabler/icons-react";

import type { EmploymentType } from "#/lib/api/offer-controller";
import { cn } from "#/lib/utils";
import { REMOTE, type OfferFilters } from "../../offer-filters";

function Chip({ on, onClick, children }: Readonly<{ on: boolean; onClick: () => void; children: React.ReactNode }>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 font-medium text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on ? "bg-ink text-white dark:bg-brand-lime dark:text-[#0f2414]" : "bg-page hover:bg-page/70",
      )}
    >
      {children}
    </button>
  );
}

/** Search and the contract and place chips, above a long list. */
export function EmbedFilters({
  value,
  onChange,
  types,
  places,
}: Readonly<{ value: OfferFilters; onChange: (f: OfferFilters) => void; types: EmploymentType[]; places: string[] }>) {
  const t = useTranslations("careers.embed");
  const tc = useTranslations("careers");
  const labels = useTranslations("labels");
  return (
    <div role="search" aria-label={t("filters")} className="space-y-2">
      <label className="flex h-11 items-center gap-2 rounded-full bg-page px-4 focus-within:ring-2 focus-within:ring-ring">
        <IconSearch aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">{t("search")}</span>
        <input
          type="search"
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
          placeholder={t("search")}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {value.q && (
          <button type="button" onClick={() => onChange({ ...value, q: "" })} aria-label={t("clearSearch")} className="text-muted-foreground">
            <IconX className="size-4" />
          </button>
        )}
      </label>
      {types.length > 0 && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
          <Chip on={value.type === null} onClick={() => onChange({ ...value, type: null })}>
            {t("allContracts")}
          </Chip>
          {types.map((type) => (
            <Chip key={type} on={value.type === type} onClick={() => onChange({ ...value, type: value.type === type ? null : type })}>
              {labels(`employmentType.${type}`)}
            </Chip>
          ))}
        </div>
      )}
      {places.length > 0 && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
          <Chip on={value.place === null} onClick={() => onChange({ ...value, place: null })}>
            {t("allPlaces")}
          </Chip>
          {places.map((place) => (
            <Chip key={place} on={value.place === place} onClick={() => onChange({ ...value, place: value.place === place ? null : place })}>
              {place === REMOTE ? tc("place.remote") : place}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
