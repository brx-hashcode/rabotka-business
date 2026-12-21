import { cache } from "react";

import type { SupportContact } from "./public-controller";

export type BusinessCountryName = { code: string; name: string };

/** The backend's list (business-catalog.ts) as of this writing: shown when it cannot be read. */
const KNOWN: BusinessCountryName[] = [
  { code: "CG", name: "Congo-Brazzaville" },
  { code: "CD", name: "Congo-Kinshasa (RDC)" },
  { code: "CM", name: "Cameroun" },
  { code: "GA", name: "Gabon" },
  { code: "BJ", name: "Bénin" },
  { code: "CI", name: "Côte d'Ivoire" },
  { code: "SN", name: "Sénégal" },
  { code: "SL", name: "Sierra Leone" },
  { code: "KE", name: "Kenya" },
  { code: "UG", name: "Ouganda" },
  { code: "RW", name: "Rwanda" },
  { code: "ZM", name: "Zambie" },
  { code: "MZ", name: "Mozambique" },
];

/**
 * The countries an organisation can sign up in, read from the server for the
 * landing: a country the backend opens shows up within the hour, no release.
 */
export async function businessCountriesServer(): Promise<BusinessCountryName[]> {
  const backend = process.env.BACKEND_URL;
  if (!backend) return KNOWN;
  try {
    const res = await fetch(new URL("/api/v1/public/business/catalog", backend), { next: { revalidate: 3600 } });
    if (!res.ok) return KNOWN;
    const { countries } = (await res.json()) as { countries?: BusinessCountryName[] };
    return countries?.length ? countries : KNOWN;
  } catch {
    return KNOWN;
  }
}

/**
 * Rabotka's contact (e-mail, phone, address, networks), as admins set it,
 * read on the server: in the footer's HTML and the Organization data, not
 * only once the page has run. Undefined when the backend is out of reach
 * (the image's build): the browser reads it then, as before.
 */
export const supportContactServer = cache(async (): Promise<SupportContact | undefined> => {
  const backend = process.env.BACKEND_URL;
  if (!backend) return undefined;
  try {
    const res = await fetch(new URL("/api/v1/public/config/contact", backend), { next: { revalidate: 3600 } });
    return res.ok ? ((await res.json()) as SupportContact) : undefined;
  } catch {
    return undefined;
  }
});
