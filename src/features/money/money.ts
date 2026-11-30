import { INTL_LOCALE, type Locale } from "#/i18n/config";

/**
 * Formatting only. Rabotka's prices are set in XAF, and a business outside the
 * CFA zone sees them in its country's currency (dollars in the DRC); the
 * backend converts and rounds them (`payment-currency/:country/prices`),
 * exactly as checkout charges. Nothing here computes a price.
 */

export function isCfa(currency: string): boolean {
  return currency === "XAF" || currency === "XOF";
}

/** « 1 000 FCFA », « 1,70 $ », « 220 Ksh » — an amount already in `currency`. */
export function formatMoney(amount: number, currency: string, locale: Locale = "fr"): string {
  const intl = INTL_LOCALE[locale];
  if (isCfa(currency)) return `${Math.round(amount).toLocaleString(intl)} FCFA`;
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat(intl, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    // A code Intl does not know: the figure and the code.
    return `${amount.toLocaleString(intl, { maximumFractionDigits: 2 })} ${currency}`;
  }
}

/** « FCFA », « $ », « Ksh »: how a currency is named beside a figure. */
export function currencyLabel(currency: string, locale: Locale = "fr"): string {
  if (isCfa(currency)) return "FCFA";
  try {
    const part = new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}

/**
 * A currency as a list shows it: « FCFA · XAF », « USD · dollar des
 * États-Unis », « KES · shilling kényan ».
 */
export function currencyOption(currency: string, locale: Locale = "fr"): string {
  if (isCfa(currency)) return `FCFA · ${currency}`;
  try {
    const name = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: "currency" }).of(currency);
    return name && name !== currency ? `${currency} · ${name}` : currency;
  } catch {
    return currency;
  }
}
