import type { Locale } from "#/i18n/config";
import type { BusinessCountryName } from "#/lib/api/catalog-server";
import { countryName } from "../country-name";
import { flagUrl } from "../globe/country-places";

/** Where Rabotka Business is open: one flag and name per country (about, recruitment-software). */
export function CountryPills({ countries, locale }: Readonly<{ countries: BusinessCountryName[]; locale: Locale }>) {
  return (
    <ul className="flex flex-wrap gap-2">
      {countries.map((c) => (
        <li key={c.code} className="inline-flex items-center gap-2 rounded-full bg-card py-2 pr-4 pl-2 font-medium text-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flagUrl(c.code, 80)} alt="" className="size-6 rounded-full object-cover" />
          {countryName(c, locale)}
        </li>
      ))}
    </ul>
  );
}
