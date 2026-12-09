import { INTL_LOCALE, type Locale } from "#/i18n/config";

/**
 * A moment as the candidate pages say it, in the reader's language and the
 * device's time: « Jeudi 11 décembre 2026 » and « 18:57 ».
 */
export function whenParts(iso: string, locale: Locale, { year = true }: { year?: boolean } = {}) {
  const d = new Date(iso);
  const day = d.toLocaleDateString(INTL_LOCALE[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(year ? { year: "numeric" } : {}),
  });
  return {
    date: `${day.charAt(0).toUpperCase()}${day.slice(1)}`,
    /** Lower case, for the middle of a sentence (« le jeudi 11 décembre »). */
    dateInline: locale === "fr" ? day : `${day.charAt(0).toUpperCase()}${day.slice(1)}`,
    time: d.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }),
  };
}

/** A short date: « 8 déc. 2026 », for a list of sessions. */
export function shortDate(iso: string, locale: Locale) {
  return new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" });
}
