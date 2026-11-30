import type { CareersOffer } from "#/lib/api/careers-controller";
import { EMPLOYMENT_LABEL, PAYMENT_SUFFIX } from "#/features/offers/offer-labels";
import { formatMoney, isCfa } from "#/features/money/money";

export type OfferCardChip = { icon: "place" | "type" | "pay"; text: string };

/** Thousands with a plain space: the card's font has no narrow one. */
const pay = (n: number, currency: string) =>
  isCfa(currency)
    ? `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`
    : formatMoney(n, currency, "fr").replace(/\s/g, " ");

/**
 * What the share image says under the title: where, what contract, how much
 * (three chips at most, so they fit on one line).
 */
export function offerCardFacts(
  o: Pick<CareersOffer, "isRemote" | "city" | "employmentType" | "amount" | "paymentFlow"> & { currency?: string },
): { chips: OfferCardChip[] } {
  const chips: OfferCardChip[] = [];
  const place = o.isRemote ? "Télétravail" : o.city?.trim();
  if (place) chips.push({ icon: "place", text: place.length > 22 ? `${place.slice(0, 21)}…` : place });
  chips.push({ icon: "type", text: EMPLOYMENT_LABEL[o.employmentType] });
  if (o.amount !== null && o.amount > 0) {
    chips.push({ icon: "pay", text: `${pay(o.amount, o.currency ?? "XAF")}${o.paymentFlow ? ` ${PAYMENT_SUFFIX[o.paymentFlow]}` : ""}` });
  }
  return { chips };
}

/** The title as large as it fits in two lines of the 1200 px card. */
export function offerCardTitleSize(title: string): number {
  const n = title.length;
  if (n <= 26) return 88;
  if (n <= 40) return 76;
  if (n <= 60) return 64;
  return 54;
}
