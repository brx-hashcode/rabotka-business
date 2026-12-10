"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { debounce, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { IconBriefcase, IconCalendar, IconMapPin, IconPlus, IconSearch, IconUsers } from "@tabler/icons-react";

import { CardGridSkeleton } from "#/components/page-skeletons";
import { Input } from "#/components/ui/input";
import { getMySubscription, mySubscriptionKey } from "#/lib/api/business-controller";
import { getOfferApprovalSettings, offerApprovalSettingsKey } from "#/lib/api/offer-approval-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { Translator } from "#/i18n/translator";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { listOffers, offersKey, type OfferListItem, type OfferStatus } from "#/lib/api/offer-controller";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";
import { offerChip, offerDate, offerPay } from "../offer-labels";
import { offersFull, offersUsed } from "#/features/subscription/offers-quota";
import { canHire } from "#/features/team/member-access";
import { useMember } from "#/features/team/use-member";

/** 12 at a time: four rows of the three-column grid, then « Voir plus ». */
const PAGE = 12;

// The same words as the cards' chips: « En ligne » is every offer still taking
// candidates, « en partie pourvue » included; « Pourvues » those filled.
// « À valider »: offers waiting for an Administrateur, shown when the organisation asks for approval.
const TABS: { key: "all" | "pending" | "active" | "filled" | "running" | "done" | "expired"; statuses?: OfferStatus[] }[] = [
  { key: "all" },
  { key: "pending", statuses: ["PENDING_APPROVAL"] },
  { key: "active", statuses: ["ACTIVE", "PARTIALLY_FILLED"] },
  { key: "filled", statuses: ["FILLED"] },
  { key: "running", statuses: ["IN_PROGRESS"] },
  { key: "done", statuses: ["COMPLETED"] },
  { key: "expired", statuses: ["EXPIRED", "CANCELLED"] },
];

/** « Mes offres »: the organisation's offers, by state, and the way to publish one. */
export function OffersPage() {
  const hire = canHire(useMember().role);
  const t = useTranslations("offers.list");
  const locale = useLocale() as Locale;
  const friendlyError = useFriendlyError();
  const tCommon = useTranslations("common");
  const whyNot = useWhyNot();
  // The tab lives in the URL (?tab=), so a reload or a shared link keeps it.
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS.map((x) => x.key)).withDefault("all"));
  const statuses = TABS.find((x) => x.key === tab)?.statuses;
  // In the URL too (?q=); asked of the server a beat after the last keystroke.
  const [q, setQ] = useQueryState("q", parseAsString.withDefault("").withOptions({ limitUrlUpdates: debounce(300) }));
  const [term, setTerm] = useState(q.trim());
  useEffect(() => {
    const timer = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: [...offersKey, "list", tab, term],
    queryFn: ({ pageParam }) => listOffers({ statuses, q: term, page: pageParam, pageSize: PAGE }),
    // The cards stay while a new search runs, rather than flashing a skeleton.
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: (last, all) => (all.length * PAGE < last.total ? all.length : undefined),
  });
  const offers = data?.pages.flatMap((p) => p.items) ?? [];
  const { data: sub } = useQuery({ queryKey: mySubscriptionKey, queryFn: getMySubscription });
  const e = sub?.entitlements;
  const atLimit = !!e && offersFull(e);
  const { data: approval } = useQuery({ queryKey: offerApprovalSettingsKey, queryFn: getOfferApprovalSettings });
  // Without approval, nothing waits: no tab for it (unless a link leads there).
  const tabs = TABS.filter((x) => x.key !== "pending" || approval?.offersNeedApproval || tab === "pending");

  return (
    <div className="w-full space-y-6 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground">
            {e
              ? e.plan
                ? publishedLine(offersUsed(e), e.activeOffersLimit, e.plan.name, t)
                : t("choosePlanFirst")
              : t("intro")}
          </p>
          {e?.plan && atLimit && (
            <p className="text-muted-foreground text-sm">
              {t("atLimit", {
                date: e.endsAt ? new Date(e.endsAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }) : "none",
              })}
            </p>
          )}
        </div>
        {!hire ? null : atLimit ? (
          <Link
            href="/app/subscription"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-card px-6 font-medium text-[15px] hover:bg-card/70"
          >
            {e?.plan ? t("upgrade") : t("choosePlan")}
          </Link>
        ) : (
          <Link
            href="/app/jobs/new"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-medium text-[15px] text-white hover:bg-ink/90"
          >
            <IconPlus className="size-5" />
            {t("new")}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label={t("state")} className="flex flex-1 flex-wrap gap-2">
          {tabs.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={tab === x.key}
              onClick={() => void setTab(x.key)}
              className={cn(
                "h-10 rounded-full px-4 font-medium text-sm transition-colors",
                tab === x.key ? "bg-selected text-selected-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`tabs.${x.key}`)}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-80">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => void setQ(e.target.value)}
            placeholder={t("search")}
            aria-label={t("searchLabel")}
            className="h-10 rounded-full border-0 bg-card pl-10 shadow-none focus-visible:ring-2 focus-visible:ring-ink/10"
          />
        </div>
      </div>

      {isLoading ? (
        <CardGridSkeleton kind="offer" />
      ) : error ? (
        <p className="rounded-3xl bg-card p-6 text-muted-foreground">{friendlyError(error, t("failed"))}</p>
      ) : offers.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-card px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-page">
            <IconBriefcase className="size-7 text-muted-foreground" />
          </span>
          <p className="font-medium">
            {term ? t("noMatch", { term }) : tab === "all" ? t("none") : t("noneInState")}
          </p>
          {tab === "all" && !term && !atLimit && (
            <Link href="/app/jobs/new" className="font-medium text-sm text-whatsapp-dark hover:underline">
              {t("publishFirst")}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} />
          ))}
        </div>
      )}

      {hasNextPage && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
            title={whyNot([isFetchingNextPage, "wait"])}
            className="rounded-full bg-card px-5 py-2 font-medium text-sm hover:bg-card/70"
          >
            {isFetchingNextPage ? tCommon("loading") : tCommon("seeMore")}
          </button>
        </div>
      )}
    </div>
  );
}

function OfferCard({ offer: o }: Readonly<{ offer: OfferListItem }>) {
  const tLabels = useTranslations("labels");
  const t = useTranslations("offers.list");
  const locale = useLocale() as Locale;
  const status = offerChip(o, tLabels);
  const when = offerDate(o.scheduledAt, o.employmentType, tLabels, locale);
  const place = o.isRemote ? tLabels("offer.remote") : [o.city, o.countryName].filter(Boolean).join(", ");
  return (
    <Link href={`/app/jobs/${o.id}`} className="flex flex-col gap-4 rounded-3xl bg-card p-6 transition-colors hover:bg-card/70">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-page px-2.5 py-1 font-medium text-xs">{tLabels(`employmentType.${o.employmentType}`)}</span>
        <span className={cn("rounded-full px-2.5 py-1 font-medium text-xs", status.className)}>{status.label}</span>
      </div>
      <h2 className="line-clamp-2 font-semibold text-lg leading-snug">{o.title}</h2>
      <ul className="mt-auto space-y-1.5 text-muted-foreground text-sm">
        {when && (
          <li className="flex items-center gap-2">
            <IconCalendar className="size-4 shrink-0" />
            <span className="truncate">{when}</span>
          </li>
        )}
        {place && (
          <li className="flex items-center gap-2">
            <IconMapPin className="size-4 shrink-0" />
            <span className="truncate">{place}</span>
          </li>
        )}
        <li className="flex items-center gap-2">
          <IconUsers className="size-4 shrink-0" />
          {o.quantity == null
            ? t("retained", { count: o.acceptedCount })
            : t("filled", { filled: o.acceptedCount, quantity: o.quantity })}
        </li>
      </ul>
      {o.amount !== null && (
        <p className="font-semibold">
          {offerPay(o.amount, o.currency, locale)} {o.paymentFlow && <span className="font-normal text-muted-foreground text-sm">{tLabels(`paymentSuffix.${o.paymentFlow}`)}</span>}
        </p>
      )}
    </Link>
  );
}

/** The plan counts offers published per period, like contacts and CVs. */
function publishedLine(published: number, limit: number | null, plan: string, t: Translator<"offers.list">): string {
  const n = t("published", { count: published });
  return limit === null ? t("unlimited", { published: n, plan }) : t("limited", { published: n, limit, plan });
}
