import type { LabelsT } from "#/i18n/translator";

/** Where an outside candidate came from, in words: a name as written, or labels.source.* . */
const TRANSLATED = new Set(["agent", "alert", "careers", "referral", "direct", "qr", "site", "jobBoard"] as const);
type Translated = typeof TRANSLATED extends Set<infer K> ? K : never;

/** The French keys stored before 2026-12-09 (the backend migrated them). */
const LEGACY: Record<string, Translated> = { alerte: "alert", carrieres: "careers", cooptation: "referral" };
/** Stored values that are not label keys as such: www.rabotka.work/job-board sends `job-board`. */
const ALIAS: Record<string, Translated> = { ...LEGACY, "job-board": "jobBoard" };
const LABEL: Record<string, string> = {
  rabotka: "Rabotka",
  google: "Google",
  bing: "Bing",
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  x: "X",
  whatsapp: "WhatsApp",
  jooble: "Jooble",
  careerjet: "Careerjet",
  indeed: "Indeed",
  fuzu: "Fuzu",
  talent: "Talent.com",
  jora: "Jora",
};

/** Session storage key: the offer page notes the source, the form sends it. */
export const SOURCE_KEY = "careers-source";

export function sourceLabel(source: string, t: LabelsT): string {
  // A CV the business imported into the offer itself.
  if (source === "import-device") return t("source.importDevice");
  if (source === "import-gmail") return t("source.importGmail");
  if (source === "import-whatsapp") return t("source.importWhatsapp");
  if (source === "import-sheet") return t("source.importSheet");
  const key = ALIAS[source] ?? source;
  if ((TRANSLATED as Set<string>).has(key)) return t(`source.${key as Translated}`);
  return LABEL[source] ?? source.charAt(0).toUpperCase() + source.slice(1);
}

const REFERRERS: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)jooble\./, "jooble"],
  [/(^|\.)careerjet\./, "careerjet"],
  [/(^|\.)indeed\./, "indeed"],
  [/(^|\.)fuzu\.com$/, "fuzu"],
];

/**
 * `?source=` when the link says it (feeds, shares, the poster), else the site
 * that sent the visitor, else « direct ». Always a clean key for the backend.
 */
export function candidateSource(param: string | null, referrer: string, ownHost: string): string {
  if (param && /^[a-z0-9-]{1,30}$/.test(param)) return param;
  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "direct";
  }
  if (!host || host === ownHost) return "direct";
  return REFERRERS.find(([re]) => re.test(host))?.[1] ?? "direct";
}

/**
 * The source to keep for this page of the visit: a link's own `?source=`
 * wins; moving on from another page of the site keeps the one the visit
 * came with (a colleague's cooptation link, LinkedIn…), rather than turning
 * it into « direct ».
 */
export function visitSource(param: string | null, referrer: string, ownHost: string, kept: string | null): string {
  const fresh = candidateSource(param, referrer, ownHost);
  if (fresh !== "direct" || !kept) return fresh;
  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return fresh;
  }
  return host === ownHost ? kept : fresh;
}
