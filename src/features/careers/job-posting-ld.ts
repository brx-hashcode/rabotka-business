import type { CareersCompany, CareersOffer } from "#/lib/api/careers-controller";

/** schema.org's employment types, as Google for Jobs reads them. */
const EMPLOYMENT_TYPE: Record<CareersOffer["employmentType"], string[]> = {
  MISSION: ["TEMPORARY"],
  CDD: ["FULL_TIME", "TEMPORARY"],
  CDI: ["FULL_TIME"],
  STAGE: ["INTERN"],
  CONSULTANT: ["CONTRACTOR"],
  INTERIM: ["TEMPORARY"],
  APPRENTISSAGE: ["INTERN"],
  VOLONTARIAT: ["VOLUNTEER"],
};

const SALARY_UNIT: Partial<Record<NonNullable<CareersOffer["paymentFlow"]>, string>> = {
  HOURLY: "HOUR",
  DAILY: "DAY",
  MONTHLY: "MONTH",
  YEARLY: "YEAR",
};

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The description as Google wants it: the full text, paragraphs kept. */
function descriptionHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/**
 * The offer as Google for Jobs reads it, from what the page itself shows: the
 * same title, text, place and pay. Applying happens on the page (`directApply`).
 * `companyUrl` is the company's careers page, its other offers.
 *
 * No `validThrough` without a closing date: a CDI or CDD stays open until the
 * business closes it, and a made-up date would take a live offer out of
 * Google's results.
 */
export function jobPostingLd(company: CareersCompany, offer: CareersOffer, url: string, companyUrl?: string) {
  const unit = offer.paymentFlow ? SALARY_UNIT[offer.paymentFlow] : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: offer.title,
    description: descriptionHtml(offer.description),
    identifier: { "@type": "PropertyValue", name: company.name, value: offer.reference },
    datePosted: offer.publishedAt,
    ...(offer.closesAt ? { validThrough: offer.closesAt } : {}),
    employmentType: EMPLOYMENT_TYPE[offer.employmentType],
    hiringOrganization: {
      "@type": "Organization",
      name: company.name,
      ...(companyUrl ? { url: companyUrl } : {}),
      ...(company.website ? { sameAs: company.website } : {}),
      ...(company.logoUrl ? { logo: company.logoUrl } : {}),
    },
    ...(offer.isRemote
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: { "@type": "Country", name: offer.countryCode ?? offer.countryName ?? "CG" },
        }
      : {
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              ...(offer.city ? { addressLocality: offer.city } : {}),
              // A two-letter code, as Google asks; the name only for an older offer without one.
              addressCountry: offer.countryCode ?? offer.countryName ?? "CG",
            },
          },
        }),
    // No pay shown, none declared: 0 means « à discuter », as on the page.
    ...(offer.amount != null && offer.amount > 0 && unit
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            // The offer's own currency (USD in the DRC); XAF for an older one.
            currency: offer.currency ?? "XAF",
            value: { "@type": "QuantitativeValue", value: offer.amount, unitText: unit },
          },
        }
      : {}),
    ...(offer.categoryName ? { industry: offer.categoryName, occupationalCategory: offer.categoryName } : {}),
    ...(offer.quantity == null ? {} : { totalJobOpenings: offer.quantity }),
    directApply: true,
    url,
  };
}

/** For a `<script type="application/ld+json">`: no `<` can close the tag early. */
export function ldScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
