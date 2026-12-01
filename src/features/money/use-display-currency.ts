"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";

import { getMyBusiness, myBusinessKey } from "#/lib/api/business-controller";
import { getLocalPrices } from "#/lib/api/payment-controller";
import { formatMoney } from "./money";

/**
 * Rabotka's prices (set in XAF) as this business sees and pays them: in its
 * organisation's country's currency (dollars in the DRC), FCFA in the CFA
 * zone. The backend converts and rounds them exactly as checkout charges;
 * nothing is computed here. Pass every XAF price the screen shows.
 */
export function useDisplayCurrency(xafs: readonly number[]): {
  /** A price from `xafs`, said in that currency; null until it is known. */
  price: (xaf: number) => string | null;
  /**
   * Every price is known. Until then a price would show in FCFA and jump:
   * draw a skeleton instead.
   */
  ready: boolean;
} {
  const locale = useLocale();
  const business = useQuery({ queryKey: myBusinessKey, queryFn: getMyBusiness });
  // The organisation's country. Without one, "XX" (no country): the backend
  // answers FCFA prices as set.
  const country = business.data?.countryCode || "XX";
  const amounts = [...new Set(xafs.filter((x) => Number.isFinite(x) && x >= 0))].sort((a, b) => a - b);
  const local = useQuery({
    queryKey: ["local-prices", country, amounts],
    queryFn: () => getLocalPrices(country, amounts),
    enabled: !business.isPending && amounts.length > 0,
    staleTime: 30 * 60 * 1000,
    // A count changing (packs) keeps the last figures until the new ones come.
    placeholderData: keepPreviousData,
  });
  const byXaf = new Map(local.data?.prices.map((p) => [p.xaf, p.amount]));
  const price = (xaf: number) => {
    const amount = byXaf.get(xaf);
    return amount === undefined || !local.data ? null : formatMoney(amount, local.data.currency, locale);
  };
  const ready = amounts.length === 0 || (!!local.data && amounts.every((x) => byXaf.has(x)));
  return { price, ready };
}
