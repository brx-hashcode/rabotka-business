import type { Locale } from "#/i18n/config";

/**
 * « (H/F) » after a French job title, as French-language job ads have it:
 * the post is open to women and men alike. Added where the offer is shown,
 * never stored. Left as it is when the title already says so: « H/F »,
 * « F/H », both forms (« Caissier ou caissière »), or a gendered ending
 * (« Assistant(e) »). English titles have no such marker. The backend's
 * careers/job-title.ts does the same for the poster.
 */
export function titleWithGender(title: string, locale: Locale): string {
  const t = title.trim();
  if (locale !== "fr" || !t || saysBoth(t)) return t;
  return `${t} (H/F)`;
}

function saysBoth(title: string): boolean {
  if (/(^|[\s(])[HF]\s*\/\s*[FH]\b/i.test(title)) return true;
  if (/\b(hommes?|femmes?)\b/i.test(title)) return true;
  if (/\(\s*[a-zèé]{1,4}\s*\)|·/i.test(title)) return true;
  // « Serveur ou serveuse », « Caissier/Caissière »: the same word twice.
  const pair = /(\p{L}{4,})\s*(?:ou|\/|or)\s*(\p{L}{4,})/iu.exec(title);
  return !!pair && pair[1].slice(0, 4).toLowerCase() === pair[2].slice(0, 4).toLowerCase();
}
