"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { getCareersCompany } from "#/lib/api/careers-controller";
import { OfferRow } from "./offer-row";

/** How many of the company's open offers a closed offer's page suggests. */
const SUGGESTED = 3;

/**
 * An offer that has closed, or never was: what a candidate finds following
 * an old link shared on WhatsApp. Rather than a dead end, the company's
 * offers still open, and its page.
 */
export function OfferClosed({ slug }: Readonly<{ slug: string }>) {
  const t = useTranslations("careers.closed");
  // The company page's own query: its list is ready if they go on to it.
  const company = useQuery({ queryKey: ["careers", slug], queryFn: () => getCareersCompany(slug), retry: false });
  const open = company.data?.offers.slice(0, SUGGESTED) ?? [];
  return (
    <section className="space-y-6 rounded-3xl bg-card p-6 sm:p-10">
      <div className="space-y-2 text-center">
        <h1 className="font-semibold text-lg">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("hint")}</p>
      </div>
      {open.length > 0 && company.data && (
        <div className="space-y-3">
          <h2 className="font-medium text-sm">{t("openNow", { company: company.data.company.name })}</h2>
          <ul className="space-y-2">
            {open.map((o) => (
              <li key={o.reference}>
                <OfferRow offer={o} href={`/careers/${slug}/${o.reference}`} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="text-center">
        <Link href={`/careers/${slug}`} className="inline-block font-medium text-sm underline underline-offset-2">
          {t("seeOthers")}
        </Link>
      </div>
    </section>
  );
}
