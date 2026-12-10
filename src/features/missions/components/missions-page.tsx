"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { IconCalendarCheck, IconCalendarEvent, IconCash, IconChevronRight, IconMapPin, IconStar, IconUsers } from "@tabler/icons-react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Bone, CardGridSkeleton, TilesSkeleton } from "#/components/page-skeletons";
import { StatTile } from "#/features/home/components/stat-tile";
import { ApplicationActions } from "#/features/offers/components/application-actions";
import { applicationStatusLabel, offerChip, offerPay, statusClass } from "#/features/offers/offer-labels";
import { allPages } from "#/lib/api/all-pages";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import {
  getOfferApplicants,
  listOffers,
  listReceivedApplications,
  offersKey,
  type OfferListItem,
} from "#/lib/api/offer-controller";
import { cn, getInitials } from "#/lib/utils";
import { pollEvery } from "#/features/layout/socket-status";
import { filledCount, filledShare } from "#/features/offers/positions";

const DAY_MS = 24 * 60 * 60 * 1000;
const HIRED = new Set(["ACCEPTED", "WAITING_PAYMENT", "STARTED", "END"]);

/**
 * Missions: the offers someone was hired on, with their team — who is
 * coming, who is on it, who finished — and what is left to do (follow an
 * unlock, rate a finished mission). The same endpoints as the client app.
 */
export function MissionsPage() {
  // The tab lives in the URL (?tab=), so a reload or a shared link keeps it.
  const t = useTranslations("missions");
  const friendlyError = useFriendlyError();
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(["current", "done"] as const).withDefault("current"));
  const offers = useQuery({
    queryKey: [...offersKey, "list", "missions"],
    queryFn: () =>
      allPages((page) => listOffers({ statuses: ["ACTIVE", "PARTIALLY_FILLED", "FILLED", "IN_PROGRESS", "COMPLETED"], page, pageSize: 100 })),
  });
  // Which offers have a hire, and how far each hire went: one call, not one per offer.
  const received = useQuery({
    queryKey: [...offersKey, "received", "missions"],
    queryFn: () => allPages((page) => listReceivedApplications(page, 100)),
    refetchInterval: () => pollEvery(30_000),
  });

  const hiresByOffer = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of received.data?.items ?? []) {
      if (HIRED.has(a.status)) m.set(a.offer.id, [...(m.get(a.offer.id) ?? []), a.status]);
    }
    return m;
  }, [received.data]);

  const missions = (offers.data?.items ?? []).filter((o) => hiresByOffer.has(o.id));
  // Done once every hire on it finished, or the offer itself is closed.
  const isDone = (o: OfferListItem) => o.status === "COMPLETED" || (hiresByOffer.get(o.id) ?? []).every((s) => s === "END");
  const current = missions.filter((o) => !isDone(o)).sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
  const done = missions.filter(isDone).sort((a, b) => (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? ""));
  const shown = tab === "current" ? current : done;

  const statuses = [...hiresByOffer.values()].flat();
  const onIt = statuses.filter((s) => s === "STARTED").length;
  const coming = statuses.filter((s) => s === "ACCEPTED" || s === "WAITING_PAYMENT").length;
  const finished = statuses.filter((s) => s === "END").length;
  const loading = offers.isLoading || received.isLoading;

  return (
    <div className="w-full space-y-6 pt-2">
      <div className="space-y-1.5">
        <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>

      {loading ? (
        <>
          <div className="rounded-3xl bg-card p-6 sm:p-8">
            <TilesSkeleton />
          </div>
          <CardGridSkeleton kind="mission" count={3} />
        </>
      ) : !offers.data || !received.data ? (
        <p className="rounded-3xl bg-card p-6 text-muted-foreground">
          {friendlyError(offers.error ?? received.error, t("unavailable"))}
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 rounded-3xl bg-card p-6 sm:gap-4 sm:p-8 xl:grid-cols-4">
            <StatTile icon={IconCalendarEvent} label={t("current")} value={String(current.length)} />
            <StatTile icon={IconUsers} label={t("coming")} value={String(coming)} hint={t("comingHint")} />
            <StatTile icon={IconCalendarCheck} label={t("onIt")} value={String(onIt)} />
            <StatTile icon={IconStar} label={t("finished")} value={String(finished)} hint={t("finishedHint")} />
          </section>

          <section className="space-y-4">
            <div role="tablist" className="inline-flex rounded-full bg-card p-1">
              {(
                [
                  ["current", t("tabCurrent"), current.length],
                  ["done", t("tabDone"), done.length],
                ] as const
              ).map(([key, label, n]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => void setTab(key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-medium text-sm",
                    tab === key ? "bg-selected text-selected-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                  <span className="tabular-nums opacity-70">{n}</span>
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-3xl bg-card px-6 py-14 text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-page">
                  <IconCalendarCheck className="size-6 text-muted-foreground" />
                </span>
                <p className="font-medium">{tab === "current" ? t("noneCurrent") : t("noneDone")}</p>
                <p className="max-w-sm text-muted-foreground text-sm">
                  {tab === "current" ? t("noneCurrentHint") : t("noneDoneHint")}
                </p>
                <Link href="/app/applications" className="mt-1 font-medium text-sm text-whatsapp-dark hover:underline">
                  {t("seeApplications")}
                </Link>
              </div>
            ) : (
              <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((o) => (
                  <MissionCard key={o.id} offer={o} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function MissionCard({ offer: o }: Readonly<{ offer: OfferListItem }>) {
  // The offer page's own query: the same rows, with whether each was rated.
  const tLabels = useTranslations("labels");
  const t = useTranslations("missions");
  const locale = useLocale() as Locale;
  const team = useQuery({ queryKey: [...offersKey, o.id, "applicants"], queryFn: () => getOfferApplicants(o.id) });
  const hired = (team.data ?? []).filter((a) => HIRED.has(a.status));
  const toRate = hired.filter((a) => a.status === "END" && !a.ratedByEmployer).length;
  const at = o.scheduledAt ? new Date(o.scheduledAt) : null;
  const days = at ? Math.ceil((at.getTime() - new Date().setHours(0, 0, 0, 0)) / DAY_MS) - 1 : null;
  const place = o.isRemote ? tLabels("offer.remote") : [o.city, o.countryName].filter(Boolean).join(", ");
  const filled = filledCount(hired.length, o.quantity);
  const share = filledShare(filled, o.quantity);

  return (
    <article className="flex h-full flex-col gap-5 rounded-3xl bg-card p-5">
      <div className="flex items-start gap-3.5">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-2xl bg-brand-lime py-2 text-[#0f2414]">
          <span className="font-semibold text-xl leading-none">{at ? at.getDate() : "—"}</span>
          <span className="mt-1 font-medium text-[11px] uppercase">{at ? at.toLocaleDateString(INTL_LOCALE[locale], { month: "short" }).replace(".", "") : ""}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <Link href={`/app/jobs/${o.id}`} className="line-clamp-2 font-semibold leading-snug hover:underline">
            {o.title}
          </Link>
          <p className="truncate text-muted-foreground text-xs">
            {at ? at.toLocaleString(INTL_LOCALE[locale], { weekday: "short", hour: "2-digit", minute: "2-digit" }) : ""}
            {place && ` · ${place}`}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 font-medium text-xs", offerChip(o, tLabels).className)}>{offerChip(o, tLabels).label}</span>
      </div>

      {(o.description || o.amount !== null || o.address) && (
        <div className="space-y-2 rounded-2xl bg-page p-3">
          {o.description && <p className="line-clamp-2 text-muted-foreground text-sm leading-relaxed">{o.description}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {o.amount !== null && (
              <span className="inline-flex items-center gap-1 font-semibold">
                <IconCash className="size-3.5 text-muted-foreground" />
                {offerPay(o.amount, o.currency, locale)}
                {o.paymentFlow && <span className="font-normal text-muted-foreground">{tLabels(`paymentSuffix.${o.paymentFlow}`)}</span>}
              </span>
            )}
            {!o.isRemote && o.address && (
              <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
                <IconMapPin className="size-3.5 shrink-0" />
                <span className="truncate">{o.address}</span>
              </span>
            )}
          </p>
        </div>
      )}

      {((days !== null && days >= 0 && o.status !== "COMPLETED") || toRate > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {days !== null && days >= 0 && o.status !== "COMPLETED" && (
            <span className="rounded-full bg-page px-2.5 py-0.5 font-medium text-xs">
              {days === 0 ? tLabels("when.today") : days === 1 ? tLabels("when.tomorrow") : tLabels("when.inDays", { days })}
            </span>
          )}
          {toRate > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-chip-amber px-2.5 py-0.5 font-medium text-chip-amber-foreground text-xs">
              <IconStar className="size-3" />
              {t("toRate", { count: toRate })}
            </span>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-muted-foreground">{t("team")}</span>
          <span className="font-medium tabular-nums">
            {team.isLoading
              ? "…"
              : o.quantity == null
                ? t("retained", { count: filled })
                : t("positions", { filled, quantity: o.quantity })}
          </span>
        </div>
        {share !== null && (
          <div className="h-1.5 overflow-hidden rounded-full bg-page">
            <div className="h-full rounded-full bg-whatsapp-dark" style={{ width: `${share}%` }} />
          </div>
        )}
      </div>

      {team.isLoading ? (
        <div className="space-y-1.5">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-2.5 rounded-2xl bg-page p-2">
              <Bone onPage className="size-9" />
              <div className="flex-1 space-y-1.5">
                <Bone onPage className="h-3.5 w-1/2" />
                <Bone onPage className="h-3 w-16 rounded-full" />
              </div>
              <Bone onPage className="size-9 rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="space-y-1.5">
          {hired.map((a) => {
            const name = `${a.worker.firstName} ${a.worker.lastName}`.trim();
            const stage = a.status === "END" && a.ratedByEmployer ? t("doneRated") : applicationStatusLabel(a.status, tLabels);
            return (
              <li key={a.applicationId} className="flex items-center gap-2.5 rounded-2xl bg-page p-2 pl-2.5">
                <Link href={`/app/candidates/${a.worker.id}`} className="group flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar className="size-9 rounded-xl">
                    {a.worker.avatarUrl && <AvatarImage src={a.worker.avatarUrl} alt="" className="object-cover" />}
                    <AvatarFallback className="rounded-xl bg-card font-medium text-xs">{getInitials(name)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-sm group-hover:underline">{name}</span>
                    <span className={cn("mt-0.5 inline-block rounded-full px-1.5 font-medium text-[11px]", statusClass(a.status))}>{stage}</span>
                  </span>
                </Link>
                <ApplicationActions applicant={a} name={name} variant="compact" />
              </li>
            );
          })}
        </ul>
      )}

      <Link href={`/app/jobs/${o.id}`} className="mt-auto inline-flex items-center gap-1 font-medium text-sm text-whatsapp-dark hover:underline">
        {t("see")}
        <IconChevronRight className="size-4" />
      </Link>
    </article>
  );
}
