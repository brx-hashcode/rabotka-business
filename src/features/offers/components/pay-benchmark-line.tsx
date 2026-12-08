"use client";

import { IconChartBar } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

import { formatMoney } from "#/features/money/money";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { getPayBenchmark, type EmploymentType, type PaymentFlow, type PayBenchmarkQuery } from "#/lib/api/offer-controller";

/**
 * « Repères de salaire », under the pay: what other offers published on
 * Rabotka pay for this métier, type and period. Nothing for a mission, a
 * remote job, before the métier is chosen, or when there are too few offers
 * to say it anonymously (the backend decides; the figures are its own).
 */
export function PayBenchmarkLine({
  category,
  employmentType,
  paymentFlow,
  currency,
  country,
  city,
}: Readonly<{
  category: string;
  employmentType: EmploymentType;
  /** None chosen yet: a contract is read per month. */
  paymentFlow: PaymentFlow | "";
  currency: string;
  /** The job's country; empty for a remote job. */
  country: string;
  city: string;
}>) {
  const t = useTranslations("offers.form.benchmark");
  const tLabels = useTranslations("labels");
  const locale = useLocale() as Locale;
  const query: PayBenchmarkQuery = {
    category,
    employmentType,
    paymentFlow: paymentFlow || "MONTHLY",
    currency,
    country,
    ...(city ? { city } : {}),
  };
  const enabled = employmentType !== "MISSION" && Boolean(category && country && currency);
  const { data } = useQuery({
    queryKey: ["pay-benchmark", query],
    queryFn: () => getPayBenchmark(query),
    enabled,
    staleTime: 30 * 60 * 1000,
  });
  if (!enabled || !data) return null;

  const money = (n: number) => formatMoney(n, data.currency, locale);
  const where = data.scope === "CITY" && city ? t("inCity", { city }) : t("inCountry");
  const per = tLabels(`paymentSuffix.${data.paymentFlow}`);
  const offers = data.offers.toLocaleString(INTL_LOCALE[locale]);
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-page px-4 py-3 text-sm">
      <IconChartBar className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span>
        {data.low === data.high
          ? t("about", { where, amount: money(data.median), per, offers, count: data.offers })
          : t("range", { where, low: money(data.low), high: money(data.high), per, offers, count: data.offers })}{" "}
        <span className="text-muted-foreground">{t("median", { amount: money(data.median), per })}</span>
      </span>
    </p>
  );
}
