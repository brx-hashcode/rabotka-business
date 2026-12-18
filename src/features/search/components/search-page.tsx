"use client";

import { useTradeName } from "#/lib/api/use-trade-name";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { debounce, parseAsString, useQueryStates } from "nuqs";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { IconLock, IconRefresh, IconSearch } from "@tabler/icons-react";

import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { CardGridSkeleton } from "#/components/page-skeletons";
import { CandidateCard } from "#/features/candidates/components/candidate-card";
import { useCities } from "#/hooks/use-geo";
import { getMyBusiness, getMySubscription, myBusinessKey, mySubscriptionKey } from "#/lib/api/business-controller";
import {
  ALL_COUNTRIES,
  findCandidates,
  getSuggestedCandidates,
  type CandidateFilters,
} from "#/lib/api/candidate-controller";
import { getBusinessCatalog } from "#/lib/api/signup-controller";
import { INTL_LOCALE } from "#/i18n/config";
import { httpStatusOf } from "#/lib/api/friendly-error";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { getJobCategories } from "#/lib/api/offer-controller";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";

const PAGE = 24;
const ANY = "any";
const trigger =
  "h-11 w-full gap-3 rounded-full border-0 bg-page px-4 font-medium shadow-none focus-visible:ring-2 focus-visible:ring-ink/10 dark:bg-page";

/** Waits for the typing to settle before searching. */
function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Recherche: every verified worker, by what they do and where — the client
 * app's worker search, with its filters. Suggestions ranked for the business
 * while nothing is asked. Reaching someone spends one contact of the plan.
 * Every filter lives in the URL (`?q&categoryId&city&minReliability&minRating&country`),
 * so an offer can open it preset and a reload keeps it.
 *
 * The business's own country by default; another one, or every one, only
 * when asked (`country`). Reaching a profile abroad carries that choice
 * (CandidateCard), as the backend refuses it otherwise.
 */
export function SearchPage() {
  const t = useTranslations("candidates.search");
  const whyNot = useWhyNot();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  const [{ q, categoryId, city, minReliability, minRating, country }, setFilters] = useQueryStates({
    q: parseAsString.withDefault("").withOptions({ limitUrlUpdates: debounce(300) }),
    categoryId: parseAsString.withDefault(ANY),
    city: parseAsString.withDefault(ANY),
    minReliability: parseAsString.withDefault(ANY),
    minRating: parseAsString.withDefault(ANY),
    country: parseAsString.withDefault(""),
  });
  const set = (key: "categoryId" | "city" | "minReliability" | "minRating") => (value: string) =>
    void setFilters({ [key]: value });

  const categories = useQuery({ queryKey: ["job-categories"], queryFn: getJobCategories, staleTime: Infinity });
  const trade = useTradeName();
  const business = useQuery({ queryKey: myBusinessKey, queryFn: getMyBusiness });
  // The countries Rabotka Business is open in: where there are profiles to find.
  const catalog = useQuery({ queryKey: ["business-catalog"], queryFn: () => getBusinessCatalog(), staleTime: Infinity });
  const own = business.data?.countryCode ?? "";
  // Their own country, said as such, is the same as no filter.
  const abroad = country !== "" && country !== own ? country : undefined;
  const cities = useCities(abroad === ALL_COUNTRIES ? "" : (abroad ?? own));
  const others = (catalog.data?.countries ?? []).filter((c) => c.code !== own);
  const ownName = business.data?.countryName ?? catalog.data?.countries.find((c) => c.code === own)?.name;
  const sub = useQuery({ queryKey: mySubscriptionKey, queryFn: getMySubscription });

  const filters: CandidateFilters = {
    q: useDebounced(q),
    categoryId: categoryId === ANY ? undefined : categoryId,
    city: city === ANY ? undefined : city,
    minReliability: minReliability === ANY ? undefined : Number(minReliability),
    minRating: minRating === ANY ? undefined : Number(minRating),
    country: abroad,
  };
  const asking = Object.values(filters).some((v) => v !== undefined && v !== "");

  const results = useInfiniteQuery({
    queryKey: ["candidates", "find", filters],
    queryFn: ({ pageParam }) => findCandidates(filters, pageParam, PAGE),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (all.length * PAGE < last.total ? all.length : undefined),
  });
  const suggested = useQuery({ queryKey: ["candidates", "suggested"], queryFn: () => getSuggestedCandidates(6), enabled: !asking });

  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const total = results.data?.pages[0]?.total ?? 0;
  // Ranked by the backend: every word first, then close profiles (some of
  // the words, or near in meaning). Only page 0 carries the summary.
  const closeOnly = results.data?.pages[0]?.closeOnly === true;
  const widen = results.data?.pages[0]?.widen ?? null;
  const firstClose = closeOnly ? -1 : items.findIndex((c) => c.match === "close");
  const locked = httpStatusOf(results.error) === 403;
  const e = sub.data?.entitlements;

  function reset() {
    void setFilters(null);
  }

  /** One click out of a search with nothing exact: another word, every country. */
  function widenChips(onPage: boolean) {
    if (!widen) return null;
    const chip = cn(
      "inline-flex h-9 items-center rounded-full px-4 font-medium text-sm",
      onPage ? "bg-card hover:bg-card/70" : "bg-page hover:bg-page/70",
    );
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-muted-foreground text-sm">{t("widenLead")}</span>
        {widen.words.map((w) => (
          <button key={w.q} type="button" className={chip} onClick={() => void setFilters({ q: w.q })}>
            {t("widenWord", { q: w.q, count: w.count })}
          </button>
        ))}
        {widen.otherCountries > 0 && (
          <button
            type="button"
            className={chip}
            onClick={() => void setFilters({ country: ALL_COUNTRIES, city: null })}
          >
            {t("widenCountries", { count: widen.otherCountries })}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground">{t("subtitle")}</p>
        </div>
        {e?.plan && (
          <p className="rounded-full bg-card px-4 py-2 font-medium text-sm">
            {t.rich(e.unlocksQuota === null ? "contactsUsed" : "contactsUsedOf", {
              used: e.unlocksUsed,
              quota: e.unlocksQuota ?? 0,
              n: (chunks) => <span className="tabular-nums">{chunks}</span>,
            })}
          </p>
        )}
      </div>

      {locked ? (
        <section className="flex flex-col items-center gap-3 rounded-3xl bg-card px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-page">
            <IconLock className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">{t("lockedTitle")}</p>
          <p className="max-w-md text-muted-foreground text-sm">
            {t("lockedText")}
          </p>
          <Link href="/app/subscription" className="mt-1 inline-flex h-11 items-center rounded-full bg-ink px-5 font-medium text-sm text-white hover:bg-ink/90">
            {t("seePlans")}
          </Link>
        </section>
      ) : (
        <>
          <section className="space-y-3 rounded-3xl bg-card p-5 sm:p-6">
            <div className="relative">
              <IconSearch className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(ev) => void setFilters({ q: ev.target.value })}
                placeholder={t("placeholder")}
                className="h-12 rounded-full border-0 bg-page pl-12 text-base shadow-none focus-visible:ring-2 focus-visible:ring-ink/10"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]">
              {/* A city belongs to one country: changing it clears the city,
                  which sits right after it. */}
              <Select value={abroad ?? ""} onValueChange={(v) => void setFilters({ country: v === own ? "" : v, city: null })}>
                <SelectTrigger aria-label={t("country")} className={trigger}>
                  <SelectValue placeholder={ownName ? t("ownCountry", { name: ownName }) : t("country")} />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={8} className="max-h-80">
                  {own && <SelectItem value={own}>{t("ownCountry", { name: ownName ?? own })}</SelectItem>}
                  {others.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name}
                    </SelectItem>
                  ))}
                  <SelectItem value={ALL_COUNTRIES}>{t("allCountries")}</SelectItem>
                </SelectContent>
              </Select>
              {/* A city is in one country: no city filter across them all. */}
              {abroad !== ALL_COUNTRIES && (
                <Select value={city} onValueChange={set("city")}>
                  <SelectTrigger aria-label={t("city")} className={trigger}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={8} className="max-h-80">
                    <SelectItem value={ANY}>{t("allCities")}</SelectItem>
                    {(cities.data ?? []).map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select value={categoryId} onValueChange={set("categoryId")}>
                <SelectTrigger aria-label={t("trade")} className={trigger}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={8} className="max-h-80">
                  <SelectItem value={ANY}>{t("allTrades")}</SelectItem>
                  {(categories.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {trade(c.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={minReliability} onValueChange={set("minReliability")}>
                <SelectTrigger aria-label={t("reliability")} className={trigger}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={8}>
                  <SelectItem value={ANY}>{t("anyReliability")}</SelectItem>
                  <SelectItem value="70">{t("reliabilityMin", { n: 70 })}</SelectItem>
                  <SelectItem value="80">{t("reliabilityMin", { n: 80 })}</SelectItem>
                  <SelectItem value="90">{t("reliabilityMin", { n: 90 })}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={minRating} onValueChange={set("minRating")}>
                <SelectTrigger aria-label={t("rating")} className={trigger}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={8}>
                  <SelectItem value={ANY}>{t("anyRating")}</SelectItem>
                  <SelectItem value="4">{t("ratingMin", { n: "4" })}</SelectItem>
                  <SelectItem value="4.5">{t("ratingMin", { n: (4.5).toLocaleString(INTL_LOCALE[locale]) })}</SelectItem>
                </SelectContent>
              </Select>
              <button
                type="button"
                onClick={reset}
                disabled={!asking}
                title={whyNot([!asking, { say: t("nothingToReset") }])}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 font-medium text-muted-foreground text-sm hover:text-foreground disabled:opacity-40"
              >
                <IconRefresh className="size-4" />
                {t("reset")}
              </button>
            </div>
          </section>

          {!asking && (suggested.isLoading || (suggested.data?.length ?? 0) > 0) && (
            <section className="space-y-4 rounded-3xl bg-card p-5 sm:p-6">
              <h2 className="font-semibold text-xl">{t("suggested")}</h2>
              {suggested.isLoading ? (
                <CardGridSkeleton kind="profile" count={3} />
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {suggested.data!.map((c) => (
                    <CandidateCard key={c.id} candidate={c} />
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="space-y-4 rounded-3xl bg-card p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold text-xl">
                {closeOnly ? t("closeTitle") : asking ? t("results") : t("all")}
              </h2>
              {results.data && (
                <span className="text-muted-foreground text-sm tabular-nums">
                  {t("count", { count: total })}
                </span>
              )}
            </div>
            {closeOnly && !results.isLoading && (
              <div className="space-y-3">
                <p className="text-muted-foreground text-sm">{t("closeText", { q: filters.q ?? "" })}</p>
                {widenChips(false)}
              </div>
            )}
            {results.isLoading ? (
              <CardGridSkeleton kind="profile" />
            ) : !results.data ? (
              <p className="text-muted-foreground">{friendlyError(results.error, t("unavailable"))}</p>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-page px-6 py-12 text-center">
                <p className="font-medium">{t("noMatch")}</p>
                <p className="max-w-sm text-muted-foreground text-sm">{t("noMatchText")}</p>
                <div className="mt-2">
                  {widenChips(true)}
                </div>
              </div>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((c, i) => (
                  <Fragment key={c.id}>
                    {i === firstClose && i > 0 && (
                      <li className="col-span-full pt-2 font-semibold text-lg">{t("closeTitle")}</li>
                    )}
                    <CandidateCard candidate={c} country={abroad} />
                  </Fragment>
                ))}
              </ul>
            )}
            {results.hasNextPage && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void results.fetchNextPage()}
                  disabled={results.isFetchingNextPage}
                  title={whyNot([results.isFetchingNextPage, "wait"])}
                  className={cn("rounded-full bg-page px-5 py-2.5 font-medium text-sm hover:bg-page/70")}
                >
                  {results.isFetchingNextPage ? t("loading") : t("more", { count: total - items.length })}
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
