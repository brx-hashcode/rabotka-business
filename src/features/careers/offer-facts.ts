import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { formatMoney } from "#/features/money/money";
import type { CareersOfferSummary } from "#/lib/api/careers-controller";

/** « Clôture dans 3 jours » from this many days left. */
export const CLOSING_SOON_DAYS = 7;

export type OfferBadge = { kind: "new" } | { kind: "closing"; days: number } | { kind: "posts"; count: number };

/**
 * What a card says about an offer beside its facts: new, closing soon, more
 * than one post. The backend decided « new » and the days left.
 */
export function offerBadges(o: Pick<CareersOfferSummary, "isNew" | "closesInDays" | "quantity">): OfferBadge[] {
  const badges: OfferBadge[] = [];
  if (o.isNew) badges.push({ kind: "new" });
  if (o.closesInDays != null && o.closesInDays <= CLOSING_SOON_DAYS) badges.push({ kind: "closing", days: o.closesInDays });
  if (o.quantity != null && o.quantity > 1) badges.push({ kind: "posts", count: o.quantity });
  return badges;
}

/**
 * The pay as a card shows it (« 350 000 FCFA / mois »), in the offer's own
 * currency; null when the offer shows none. `suffix` names the payment flow.
 */
export function offerPay(
  o: Pick<CareersOfferSummary, "amount" | "currency" | "paymentFlow">,
  locale: Locale,
  suffix: (flow: NonNullable<CareersOfferSummary["paymentFlow"]>) => string,
): string | null {
  if (o.amount == null || o.amount <= 0) return null;
  const amount = formatMoney(o.amount, o.currency ?? "XAF", locale);
  return o.paymentFlow ? `${amount} ${suffix(o.paymentFlow)}` : amount;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * « il y a 3 jours », « aujourd'hui », « il y a 2 semaines »: how long ago
 * an offer went online, in the visitor's language.
 */
export function publishedAgo(iso: string, now: Date, locale: Locale): string {
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], { numeric: "auto" });
  const days = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
  if (days < 7) return rtf.format(-days, "day");
  if (days < 30) return rtf.format(-Math.floor(days / 7), "week");
  if (days < 365) return rtf.format(-Math.floor(days / 30), "month");
  return rtf.format(-Math.floor(days / 365), "year");
}
