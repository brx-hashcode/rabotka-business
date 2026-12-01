import type { LinkedinInfo, LinkedinPost } from "#/lib/api/linkedin-controller";
import type { EmploymentType, PaymentFlow } from "#/lib/api/offer-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { formatMoney, isCfa } from "#/features/money/money";
import { contentLocale, contentMessages } from "#/i18n/content";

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

/**
 * The post's text before the recruiter edits it: who hires and what, the
 * essentials in one glance, the start of the description, and the link to
 * apply — the picture above carries no link of its own. Written in the
 * offer's language (its title and description tell), not the screen's.
 */
export function defaultLinkedinText(
  o: LinkedinOfferText,
  { hashtags = true, locale = contentLocale([o.description, o.title]) }: { hashtags?: boolean; locale?: Locale } = {},
): string {
  const { offers, labels } = contentMessages(locale);
  const place = o.isRemote ? offers("linkedinPost.remote") : o.city?.trim();
  const facts = [
    place ? `📍 ${place}` : null,
    `💼 ${labels(`employmentType.${o.employmentType}`)}`,
    o.amount && o.amount > 0 ? `💰 ${pay(o.amount, o.currency)}${o.paymentFlow ? ` ${labels(`paymentSuffix.${o.paymentFlow}`)}` : ""}` : null,
  ].filter(Boolean);
  const date = o.scheduledAt ? new Date(o.scheduledAt) : null;
  const when =
    date && !Number.isNaN(date.getTime())
      ? `📅 ${offers(o.employmentType === "MISSION" ? "linkedinPost.missionOn" : "linkedinPost.applyUntil", {
          date: date.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }),
        })}`
      : null;
  const tags = [...(offers.raw("linkedinPost.tags") as string[]).map((tag) => `#${tag}`), hashtag(place), hashtag(o.categoryName)].filter((t, i, all): t is string => !!t && all.indexOf(t) === i);

  return [
    `🚀 ${o.companyName ? offers("linkedinPost.hiring", { company: o.companyName, title: o.title }) : offers("linkedinPost.weHire", { title: o.title })}`,
    [facts.join(" · "), when].filter(Boolean).join("\n"),
    o.description.trim() ? descriptionExcerpt(o.description) : null,
    `👉 ${offers("linkedinPost.apply", { url: o.url })}`,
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
    amount: o.amount,
    currency: o.currency,
    paymentFlow: o.paymentFlow,
    scheduledAt: o.scheduledAt,
    description: o.description,
    categoryName: categoryName ?? null,
  };
}
