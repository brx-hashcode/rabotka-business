"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { debounce, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { IconCalendarEvent, IconCalendarPlus, IconClock, IconInbox, IconSearch, IconShieldCheck } from "@tabler/icons-react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { CardGridSkeleton } from "#/components/page-skeletons";
import { CardColumns } from "#/components/card-columns";
import { ExternalApplicationCard, externalStage } from "./external-application-card";
import { ApplicationActions } from "#/features/offers/components/application-actions";
import { InterviewLine, latestInterview } from "#/features/interviews/components/interview-bits";
import { ScheduleInterviewDialog } from "#/features/interviews/components/schedule-interview-dialog";
import { interviewsKey, listInterviews } from "#/lib/api/interview-controller";
import type { Interview } from "#/lib/api/types";
import { applicationStatusLabel, applicationStage, isRecruiting, statusClass, type ApplicationStage } from "#/features/offers/offer-labels";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { LabelsT } from "#/i18n/translator";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { externalApplicationsKey, listExternalApplications } from "#/lib/api/careers-controller";
import { listReceivedApplications, offersKey, type ReceivedApplication } from "#/lib/api/offer-controller";
import { cn, getInitials } from "#/lib/utils";
import { LinkedinBadge } from "#/features/candidates/components/applicant-linkedin";
import { useWhyNot } from "#/lib/use-why-not";
import { TeamOpinionButton } from "#/features/team/components/team-opinion";
import { canHire } from "#/features/team/member-access";
import { useMember } from "#/features/team/use-member";
import { pollEvery } from "#/features/layout/socket-status";
import { isAnalysing } from "../analysing";

const PAGE = 100;
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const TABS: { key: "all" | ApplicationStage }[] = [{ key: "new" }, { key: "viewed" }, { key: "hired" }, { key: "closed" }, { key: "all" }];

/**
 * Every application to the business's offers, in one inbox — the client
 * app's « Candidatures reçues » endpoint. Decided here as on an offer's page:
 * retain, turn down, follow the unlock, write, rate.
 */
export function ApplicationsPage() {
  const t = useTranslations("applications");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const query = useInfiniteQuery({
    queryKey: [...offersKey, "received"],
    queryFn: ({ pageParam }) => listReceivedApplications(pageParam, PAGE),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (all.length * PAGE < last.total ? all.length : undefined),
    // A candidate's side moves on its own (applying, paying their part). Only
    // while just the first page is loaded: past it, every page was fetched
    // again every 30 s.
    refetchInterval: (q) => ((q.state.data?.pages.length ?? 1) > 1 ? false : pollEvery(30_000)),
  });
  const all = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  // The interviews already proposed, to show each on its candidate's card.
  const interviews = useQuery({ queryKey: [...interviewsKey, "all"], queryFn: () => listInterviews() });
  const external = useQuery({
    queryKey: externalApplicationsKey,
    queryFn: () => listExternalApplications(),
    // A CV being read gets its score in a few seconds.
    refetchInterval: (q) => (q.state.data?.some(isAnalysing) ? pollEvery(4000, 20_000) : false),
  });
  const total = query.data?.pages[0]?.total ?? 0;

  // Opened from a notification: that application, on its own tab, in view.
  const focusId = useSearchParams().get("candidature");
  const focused = focusId ? all.find((a) => a.applicationId === focusId) : undefined;
  // The tab lives in the URL. A notification's link carries none, so the
  // candidature it opens picks its own tab until one is chosen by hand.
  const [picked, setTab] = useQueryState("onglet", parseAsStringLiteral(TABS.map((t) => t.key)));
  const tab = picked ?? (focused ? applicationStage(focused.status) : "new");
  // A candidature opened from a notification belongs on its offer's page,
  // with the offer's other candidates: go there once it is known.
  const router = useRouter();
  const focusedOffer = focused?.offer.id ?? external.data?.find((a) => a.id === focusId)?.offer.id;
  // On the way to the offer: keep the list hidden rather than flash it.
  const forwarding = !!focusId && (query.isLoading || external.isLoading || !!focusedOffer);
  useEffect(() => {
    if (focusId && focusedOffer) {
      router.replace(`/espace/offres/${encodeURIComponent(focusedOffer)}?candidature=${encodeURIComponent(focusId)}`);
    }
  }, [focusId, focusedOffer, router]);
  // The filters live in the URL too (?offre=, ?q=), so a reload keeps them.
  const [offerId, setOfferId] = useQueryState("offre", parseAsString.withDefault("all"));
  const [q, setQ] = useQueryState("q", parseAsString.withDefault("").withOptions({ limitUrlUpdates: debounce(300) }));

  const offers = useMemo(() => {
    const byId = new Map<string, { id: string; title: string; n: number }>();
    for (const a of all) {
      const o = byId.get(a.offer.id) ?? { id: a.offer.id, title: a.offer.title, n: 0 };
      o.n++;
      byId.set(a.offer.id, o);
    }
    for (const a of external.data ?? []) {
      const o = byId.get(a.offer.id) ?? { id: a.offer.id, title: a.offer.title, n: 0 };
      o.n++;
      byId.set(a.offer.id, o);
    }
    return [...byId.values()].sort((a, b) => b.n - a.n);
  }, [all, external.data]);

  const scoped = all.filter((a) => (offerId === "all" || a.offer.id === offerId) && (!q.trim() || fold(`${a.worker.firstName} ${a.worker.lastName} ${a.offer.title}`).includes(fold(q.trim()))));
  const scopedExternal = (external.data ?? []).filter(
    (a) => (offerId === "all" || a.offer.id === offerId) && (!q.trim() || fold(`${a.firstName} ${a.lastName} ${a.email} ${a.offer.title}`).includes(fold(q.trim()))),
  );
  const count = (k: (typeof TABS)[number]["key"]) =>
    k === "all"
      ? scoped.length + scopedExternal.length
      : scoped.filter((a) => applicationStage(a.status) === k).length + scopedExternal.filter((a) => externalStage(a) === k).length;
  const shown = tab === "all" ? scoped : scoped.filter((a) => applicationStage(a.status) === tab);
  const shownExternal = tab === "all" ? scopedExternal : scopedExternal.filter((a) => externalStage(a) === tab);

  return (
    <div className="w-full space-y-6 pt-2">
      <div className="space-y-1.5">
        <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>

      <section className="space-y-5 rounded-3xl bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-60 flex-1">
            <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => void setQ(e.target.value)}
              placeholder={t("search")}
              className="h-11 rounded-full border-0 bg-page pl-10 shadow-none focus-visible:ring-2 focus-visible:ring-ink/10"
            />
          </div>
          {offers.length > 1 && (
            <Select value={offerId} onValueChange={(v) => void setOfferId(v)}>
              <SelectTrigger
                aria-label={t("offer")}
                className="h-11 w-full gap-3 rounded-full border-0 bg-page px-4 font-medium shadow-none focus-visible:ring-2 focus-visible:ring-ink/10 sm:w-80 dark:bg-page"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" sideOffset={8} className="max-h-96 w-[var(--radix-select-trigger-width)] min-w-80">
                <SelectItem value="all" className="[&>span:last-child]:flex-1 [&>span:last-child]:gap-3">
                  <span className="flex-1">{t("allOffers")}</span>
                  <span className="text-muted-foreground tabular-nums">{all.length}</span>
                </SelectItem>
                {offers.map((o) => (
                  <SelectItem key={o.id} value={o.id} className="[&>span:last-child]:min-w-0 [&>span:last-child]:flex-1 [&>span:last-child]:gap-3">
                    <span className="min-w-0 flex-1 truncate">{o.title}</span>
                    <span className="text-muted-foreground tabular-nums">{o.n}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div role="tablist" aria-label={t("stage")} className="flex gap-1 overflow-x-auto rounded-full bg-page p-1">
          {TABS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={tab === x.key}
              onClick={() => void setTab(x.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium text-sm transition-colors",
                tab === x.key ? "bg-selected text-selected-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`tabs.${x.key}`)}
              <span className="tabular-nums opacity-70">{count(x.key)}</span>
            </button>
          ))}
        </div>

        {query.isLoading || forwarding ? (
          <CardGridSkeleton kind="application" />
        ) : !query.data ? (
          <p className="text-muted-foreground">{friendlyError(query.error, t("unavailable"))}</p>
        ) : shown.length + shownExternal.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-page px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-card">
              <IconInbox className="size-6 text-muted-foreground" />
            </span>
            <p className="font-medium">{all.length + scopedExternal.length === 0 ? t("noneYet") : t("noneHere")}</p>
            <p className="max-w-sm text-muted-foreground text-sm">
              {all.length + scopedExternal.length === 0
                ? t("noneYetHint")
                : tab === "new"
                  ? t("allAnswered")
                  : t("changeFilter")}
            </p>
          </div>
        ) : (
          <CardColumns maxColumns={2}>
            {shown.map((a) => (
              <ApplicationCard
                key={a.applicationId}
                application={a}
                focused={a.applicationId === focusId}
                interview={latestInterview(interviews.data, (i) => i.applicationId === a.applicationId)}
              />
            ))}
            {shownExternal.map((a) => (
              <ExternalApplicationCard key={a.id} application={a} />
            ))}
          </CardColumns>
        )}

        {query.hasNextPage && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
              title={whyNot([query.isFetchingNextPage, "wait"])}
              className="rounded-full bg-page px-5 py-2 font-medium text-sm hover:bg-page/70"
            >
              {query.isFetchingNextPage ? t("loadingMore") : t("loadOlder", { count: total - all.length })}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days since `iso`. A module helper: reading the clock is not render's business. */
function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
}

function ago(iso: string, t: LabelsT): string {
  const days = daysSince(iso);
  if (days <= 0) return t("when.today");
  if (days === 1) return t("when.yesterday");
  return t("when.daysAgo", { days });
}

/** One application: who, for which offer, how long it has waited — and the decision. */
function ApplicationCard({
  application: a,
  focused,
  interview,
}: Readonly<{ application: ReceivedApplication; focused?: boolean; interview?: Interview }>) {
  const name = `${a.worker.firstName} ${a.worker.lastName}`.trim();
  const tLabels = useTranslations("labels");
  const t = useTranslations("applications");
  const locale = useLocale() as Locale;
  const [planning, setPlanning] = useState(false);
  const hire = canHire(useMember().role);
  const stage = applicationStage(a.status);
  const waitingDays = a.status === "PENDING" ? daysSince(a.createdAt) : 0;
  const at = a.offer.scheduledAt ? new Date(a.offer.scheduledAt) : null;
  return (
    <li
      id={`candidature-${a.applicationId}`}
      className={cn("flex scroll-mt-24 flex-col gap-4 rounded-3xl bg-page p-5", focused && "ring-2 ring-whatsapp-dark")}
    >
      <div className="flex items-start gap-3.5">
        <Link href={`/espace/candidats/${a.worker.id}`} className="shrink-0">
          <Avatar className="size-14 rounded-2xl">
            {a.worker.avatarUrl && <AvatarImage src={a.worker.avatarUrl} alt="" className="object-cover" />}
            <AvatarFallback className="rounded-2xl bg-brand-lime font-semibold text-[#0f2414]">{getInitials(name)}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={`/espace/candidats/${a.worker.id}`} className="truncate font-semibold hover:underline">
              {name}
            </Link>
            <LinkedinBadge url={a.worker.linkedinUrl} name={name} link />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("rounded-full px-2 py-0.5 font-medium text-[11px]", statusClass(a.status))}>
              {applicationStatusLabel(a.status, tLabels)}
            </span>
            <span className="text-muted-foreground text-xs">{ago(a.createdAt, tLabels)}</span>
          </p>
          {a.worker.reliabilityScore !== null && (
            <p className="mt-1 inline-flex items-center gap-1 font-medium text-xs">
              <IconShieldCheck className="size-3.5 text-whatsapp-dark" />
              {t("reliability", { score: a.worker.reliabilityScore })}
            </p>
          )}
        </div>
      </div>

      <Link href={`/espace/offres/${a.offer.id}`} className="group space-y-0.5 rounded-2xl bg-card p-3">
        <span className="block text-muted-foreground text-[11px] uppercase tracking-wide">{t("forOffer")}</span>
        <span className="line-clamp-1 font-medium text-sm group-hover:underline">{a.offer.title}</span>
        {at && (
          <span className="flex items-center gap-1 text-muted-foreground text-xs">
            <IconCalendarEvent className="size-3.5" />
            {at.toLocaleDateString(INTL_LOCALE[locale], { weekday: "short", day: "numeric", month: "long" })}
          </span>
        )}
      </Link>

      {waitingDays >= 2 && (
        <p className="-mt-1 flex items-center gap-1.5 text-chip-amber-foreground text-xs">
          <IconClock className="size-3.5" />
          {t("waiting", { days: waitingDays })}
        </p>
      )}

      {interview ? (
        <Link href="/espace/entretiens" className="-mt-1 rounded-2xl bg-card px-3 py-2.5 hover:bg-card/70">
          <InterviewLine interview={interview} />
        </Link>
      ) : (
        hire &&
        stage !== "closed" && (
          <button
            type="button"
            onClick={() => setPlanning(true)}
            className="-mt-1 inline-flex items-center gap-1.5 self-start font-medium text-sm underline-offset-2 hover:underline"
          >
            <IconCalendarPlus className="size-4" />
            {t("plan")}
          </button>
        )
      )}

      {/* One row: the team's opinions on the left, the decisions on the right. */}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <TeamOpinionButton kind="rabotka" id={a.applicationId} name={name} className="mr-auto bg-card" />
        <ApplicationActions applicant={a} name={name} variant="card" recruiting={isRecruiting(a.offer.status)} />
      </div>
      {planning && (
        <ScheduleInterviewDialog
          open={planning}
          onOpenChange={setPlanning}
          candidate={{ name, applicationId: a.applicationId }}
          jobTitle={a.offer.title}
        />
      )}
    </li>
  );
}
