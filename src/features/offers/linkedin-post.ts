import type { LinkedinInfo, LinkedinPost } from "#/lib/api/linkedin-controller";
import type { EmploymentType, PaymentFlow } from "#/lib/api/offer-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { formatMoney, isCfa } from "#/features/money/money";
import { contentLocale, contentMessages } from "#/i18n/content";
import { titleWithGender } from "./job-title";

/** What the LinkedIn post says about the offer. */
export type LinkedinOfferText = {
  title: string;
  companyName: string | null;
  employmentType: EmploymentType;
  isRemote: boolean;
  city: string | null;
  amount: number | null;
  /** The currency `amount` is in (USD in the DRC). */
  currency: string;
  paymentFlow: PaymentFlow | null;
  /** A mission's date, or the day applications close. */
  scheduledAt: string | null;
  description: string;
  categoryName: string | null;
  /** The careers page, where candidates apply (tagged ?source=linkedin). */
  url: string;
  /** The job's country, for the place and a hashtag. */
  countryName?: string | null;
};

/** The pay in its currency: « 15 000 FCFA » (plain spaces, as LinkedIn shows them), « 50 $ ». */
const pay = (n: number, currency: string) =>
  isCfa(currency)
    ? `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`
    : formatMoney(n, currency, "fr").replace(/\s/g, " ");

/** A hashtag from a name: « Brazzaville », « Nettoyage » ; none from punctuation alone. */
function hashtag(name: string | null | undefined): string | null {
  const word = (name ?? "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return word ? `#${word}` : null;
}

/** The description's start, cut at a sentence (or a word) near `max` characters. */
export function descriptionExcerpt(text: string, max = 380): string {
  const flat = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
  if (sentence > max * 0.5) return cut.slice(0, sentence + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
}

/** The organisation presenting itself: its name is already in the post. */
const ORG = /^(qui sommes-nous|à propos|a propos|présentation|about us|who we are)\b/i;
/** The list of documents the ad asks for. */
const DOSSIER =
  /^(dossier de candidature|pi[eè]ces? (?:à|a) fournir|documents? (?:à|a) fournir|documents? requis|application documents|documents required)\s*:?$/i;
const BULLET = /^\s*[-–•*]\s+/;

/** A section's title: a short line with no sentence's end, more lines under it. */
const isHeading = (line: string) => line.length <= 60 && !/[.!?]$/.test(line.trim());

/**
 * What opens the post: the first paragraph about the job (not the one
 * presenting the organisation, not a list): its question to the candidate
 * and who is looked for, when the AI wrote the ad.
 */
export function postIntro(description: string, max = 280): string | null {
  for (const block of description.split(/\n\s*\n/)) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const heading = lines.length > 1 && isHeading(lines[0]) ? lines[0] : null;
    if (heading && ORG.test(heading)) continue;
    const body = heading ? lines.slice(1) : lines;
    if (!body.length || body.some((l) => BULLET.test(l))) continue;
    return descriptionExcerpt(body.join(" "), max);
  }
  return null;
}

/** The documents the ad asks for (« Dossier de candidature »), as listed. */
export function applicationDocuments(description: string): string[] {
  const lines = description.split("\n").map((l) => l.trim());
  const at = lines.findIndex((l) => DOSSIER.test(l));
  if (at < 0) return [];
  const out: string[] = [];
  for (let i = at + 1; i < lines.length && BULLET.test(lines[i]); i++) out.push(lines[i].replace(BULLET, ""));
  return out.slice(0, 8);
}

/**
 * The post's text before the recruiter edits it, as recruitment posts are
 * written: who hires, a line to the right candidate, the job (« (H/F) » in
 * French) and its essentials, the documents to prepare, the deadline, the
 * link to apply (the picture above carries no link of its own), a call to
 * share. Written in the offer's language (its title and description tell),
 * not the screen's.
 */
export function defaultLinkedinText(
  o: LinkedinOfferText,
  { hashtags = true, locale = contentLocale([o.description, o.title]) }: { hashtags?: boolean; locale?: Locale } = {},
): string {
  const { offers, labels } = contentMessages(locale);
  const place = o.isRemote ? offers("linkedinPost.remote") : o.city?.trim();
  // « Brazzaville, Cameroun » but not « Brazzaville, Congo-Brazzaville ».
  const country = o.countryName?.trim() && !(place && o.countryName.toLowerCase().includes(place.toLowerCase())) ? o.countryName.trim() : null;
  const facts = [
    `💼 ${labels(`employmentType.${o.employmentType}`)}`,
    place ? `📍 ${[place, o.isRemote ? null : country].filter(Boolean).join(", ")}` : null,
    o.amount && o.amount > 0 ? `💰 ${pay(o.amount, o.currency)}${o.paymentFlow ? ` ${labels(`paymentSuffix.${o.paymentFlow}`)}` : ""}` : null,
  ].filter(Boolean);
  const date = o.scheduledAt ? new Date(o.scheduledAt) : null;
  const known = date && !Number.isNaN(date.getTime()) ? date : null;
  const mission = o.employmentType === "MISSION";
  const day = known?.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", ...(mission ? {} : { year: "numeric" }) });
  // No hour chosen is the end of the day: the date alone says it.
  const hour = known && !(known.getHours() === 23 && known.getMinutes() === 59) ? known.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }) : null;
  const when = day
    ? mission
      ? `📅 ${offers("linkedinPost.missionOn", { date: day })}`
      : `🗓️ ${hour ? offers("linkedinPost.deadlineAt", { date: day, time: hour }) : offers("linkedinPost.deadline", { date: day })}`
    : null;
  const intro = o.description.trim() ? postIntro(o.description) : null;
  const documents = applicationDocuments(o.description);
  const tags = [
    ...(offers.raw("linkedinPost.tags") as string[]).map((tag) => `#${tag}`),
    hashtag(o.companyName),
    hashtag(o.isRemote ? null : o.city),
    hashtag(o.isRemote ? null : o.countryName),
    hashtag(o.categoryName),
  ].filter((t, i, all): t is string => !!t && all.indexOf(t) === i);

  return [
    `🚀 ${o.companyName ? offers("linkedinPost.hiring", { company: o.companyName }) : offers("linkedinPost.weHire")}`,
    intro,
    [`📌 ${titleWithGender(o.title, locale)}`, facts.join(" · ")].join("\n"),
    documents.length ? [`📋 ${offers("linkedinPost.documents")}`, ...documents.map((d) => `- ${d}`)].join("\n") : null,
    when,
    `👉 ${offers("linkedinPost.apply", { url: o.url })}`,
    `🔄 ${offers("linkedinPost.share")}`,
    hashtags ? tags.join(" ") : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * What the « Publier sur LinkedIn » dialog shows:
 * - `share`: Rabotka's LinkedIn app is not set up, only the share link;
 * - `upgrade`: the plan leaves « Publier sur LinkedIn » out: the share link,
 *   and where to get it;
 * - `connect` / `expired`: the person connects (again) first;
 * - `pending`: a post is on its way; `posted`: it is online;
 * - `ready`: write the text and publish.
 */
export type LinkedinDialogState = "share" | "upgrade" | "connect" | "expired" | "pending" | "posted" | "ready";

export function linkedinDialogState(info: LinkedinInfo | undefined, posts: LinkedinPost[] | undefined): LinkedinDialogState {
  if (!info?.available) return "share";
  if (info.included === false) return "upgrade";
  if (!info.account) return "connect";
  if (info.account.expired) return "expired";
  const latest = posts?.[0];
  if (latest?.status === "QUEUED") return "pending";
  if (posts?.some((p) => p.status === "PUBLISHED")) return "posted";
  return "ready";
}

/** An offer of the business space, as the LinkedIn post describes it. */
export function linkedinOffer(
  o: {
    id: string;
    reference: string;
    title: string;
    employmentType: EmploymentType;
    isRemote: boolean;
    city: string | null;
    countryName?: string | null;
    amount: number | null;
    currency: string;
    paymentFlow: PaymentFlow | null;
    scheduledAt: string | null;
    description: string;
  },
  companyName: string | null | undefined,
  categoryName: string | null | undefined,
) {
  return {
    id: o.id,
    reference: o.reference,
    title: o.title,
    companyName: companyName ?? null,
    employmentType: o.employmentType,
    isRemote: o.isRemote,
    city: o.city,
    countryName: o.countryName ?? null,
    amount: o.amount,
    currency: o.currency,
    paymentFlow: o.paymentFlow,
    scheduledAt: o.scheduledAt,
    description: o.description,
    categoryName: categoryName ?? null,
  };
}
