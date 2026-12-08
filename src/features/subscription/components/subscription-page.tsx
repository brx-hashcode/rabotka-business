"use client";

import { de } from "#/features/subscription/french";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconCalendarRepeat,
  IconCheck,
  IconClock,
  IconFileSearch,
  IconFileText,
  IconInfoCircle,
  IconLockOpen,
  IconPlayerPlay,
  IconShieldCheck,
  IconUserCheck,
  IconUserSearch,
  IconWand,
  IconClipboardCheck,
  IconId,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Bone } from "#/components/page-skeletons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import {
  getMyBusiness,
  getMySubscription,
  myBusinessKey,
  mySubscriptionKey,
  startPeriodNow,
  subscribeToPlan,
} from "#/lib/api/business-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { Translator } from "#/i18n/translator";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { getPaymentGateways } from "#/lib/api/payment-controller";
import { featuredPlanId } from "../featured-plan";
import { runningBillingPeriod } from "../running-period";
import { localMobileMoney } from "../local-mobile-money";
import type { BusinessPlan, MySubscription, SubscriptionPeriod, SubscriptionStatus } from "#/lib/api/types";
import { cn } from "#/lib/utils";
import { offersPerPeriodLabel, offersUsed } from "../offers-quota";
import { teamLine } from "../team-places";
import { packCredits, planShare } from "../packs";
import { usePacks } from "../use-packs";
import { PacksSection } from "./packs-section";
import { useDisplayCurrency } from "#/features/money/use-display-currency";

type Period = "MONTHLY" | "ANNUAL";

type SubT = Translator<"subscription">;

const STATUS: Record<SubscriptionStatus, string> = {
  TRIAL: "bg-chip-violet text-chip-violet-foreground",
  ACTIVE: "bg-chip-green text-chip-green-foreground",
  EXPIRED: "bg-page text-muted-foreground",
  CANCELLED: "bg-page text-muted-foreground",
};

const date = (iso: string, locale: Locale) =>
  new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });

const TABS = ["formule", "packs"] as const;

/**
 * « Abonnement »: the plan the organisation has now, what it used, and the
 * plans it can choose (monthly or yearly). Choosing one opens the dashboard's
 * pay page; the period starts when the payment succeeds — after the running
 * one when renewing early, so no day is lost. The packs are a tab of their
 * own (?onglet=packs), so neither makes the page long; the tab only shows
 * with a plan running and packs on sale or bought.
 */
export function SubscriptionPage() {
  const t = useTranslations("subscription.page");
  const friendlyError = useFriendlyError();
  const { data, isLoading, error } = useQuery({ queryKey: mySubscriptionKey, queryFn: getMySubscription });
  const packs = usePacks();
  const [tab, setTab] = useQueryState("onglet", parseAsStringLiteral(TABS).withDefault("formule"));
  const hasPacks =
    !!data?.entitlements.plan && ((packs.data?.onSale.length ?? 0) > 0 || (packs.data?.credits.length ?? 0) > 0);
  const onPacks = hasPacks && tab === "packs";

  // Opened from a notification: what it is about, in view and ringed — a
  // queued period by its id, the running plan, or the plans to choose.
  const focus = useSearchParams().get("periode");
  const target = !focus || !data
    ? null
    : data.upcoming.some((p) => p.id === focus)
      ? `periode-${focus}`
      : focus === "formules"
        ? "formules"
        : "formule-actuelle";
  useEffect(() => {
    if (!target) return;
    if (tab === "packs") void setTab(null);
    const t = setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened notice
  }, [target]);

  return (
    <div className="w-full space-y-8 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground">
            {onPacks
              ? t("introPacks")
              : t("intro")}
          </p>
        </div>
        {hasPacks && (
          <div role="tablist" aria-label={t("title")} className="inline-flex rounded-full bg-card p-1">
            {TABS.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={(onPacks ? "packs" : "formule") === key}
                onClick={() => void setTab(key === "formule" ? null : key)}
                className={cn(
                  "h-10 rounded-full px-5 font-medium text-sm transition-colors",
                  (onPacks ? "packs" : "formule") === key ? "bg-ink text-white" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(`tabs.${key}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <div className="space-y-5 rounded-3xl bg-card p-6 sm:p-8">
            <Bone className="h-7 w-40" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Bone className="h-20 rounded-2xl" />
              <Bone className="h-20 rounded-2xl" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-4 rounded-3xl bg-card p-6">
                <Bone className="h-6 w-28" />
                <Bone className="h-10 w-40" />
                <Bone className="h-4 w-3/4" />
                <Bone className="h-4 w-2/3" />
                <Bone className="h-12 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ) : !data ? (
        <p className="rounded-3xl bg-card p-6 text-muted-foreground">
          {friendlyError(error, t("loadFailed"))}
        </p>
      ) : (
        <>
          <PayCountryNotice />
          {onPacks ? (
            <PacksSection data={data} />
          ) : (
            <>
              <CurrentPlan data={data} focused={target} />
              <PlanChooser data={data} focused={target === "formules"} />
            </>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Before choosing: an organisation whose country has no mobile money network
 * the gateway charges learns now, not at checkout, that it pays with a number
 * from another country, or writes to support for another way.
 */
function PayCountryNotice() {
  const t = useTranslations("subscription.page");
  const business = useQuery({ queryKey: myBusinessKey, queryFn: getMyBusiness });
  const gateways = useQuery({ queryKey: ["payment-gateways"], queryFn: getPaymentGateways, staleTime: 10 * 60 * 1000 });
  const gateway = gateways.data?.gateways?.find((g) => g.key === gateways.data?.active);
  const local = localMobileMoney(business.data?.countryCode, gateway?.operators ?? []);
  if (!local || local.covered) return null;
  const some = local.elsewhere.slice(0, 3);
  return (
    <div className="flex items-start gap-3 rounded-3xl bg-card p-5 text-sm">
      <IconInfoCircle className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <p>
        {t.rich("notice", {
          countries: some.length > 0 ? `${some.join(", ")}${local.elsewhere.length > some.length ? "…" : ""}` : "none",
          link: (chunks) => (
            <Link href="/espace/reclamations" className="font-medium underline underline-offset-2">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

function CurrentPlan({ data, focused }: Readonly<{ data: MySubscription; focused: string | null }>) {
  const t = useTranslations("subscription.current");
  const ts = useTranslations("subscription");
  const locale = useLocale();
  const e = data.entitlements;
  const ring = focused === "formule-actuelle" && "ring-2 ring-whatsapp-dark";
  if (!e.plan || !e.status) {
    return (
      <section id="formule-actuelle" className={cn("scroll-mt-24 space-y-2 rounded-3xl bg-card p-6", ring)}>
        <h2 className="font-semibold text-lg">{t("noneTitle")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("noneText")}
        </p>
      </section>
    );
  }
  // Contacts, CVs and AI drafts count per period; online offers do not.
  // An annual plan's counters start again every month: the date they do, else the period's end.
  const renews = e.countersResetAt
    ? t("renewsMonth", { date: date(e.countersResetAt, locale) })
    : e.endsAt
      ? t("renewsPeriod", { date: date(e.endsAt, locale) })
      : undefined;
  return (
    <section id="formule-actuelle" className={cn("scroll-mt-24 space-y-6 rounded-3xl bg-card p-6", ring)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-2xl tracking-tight">{e.plan.name}</h2>
            <span className={cn("rounded-full px-2.5 py-1 font-medium text-xs", STATUS[e.status])}>{ts(`status.${e.status}`)}</span>
          </div>
          {e.endsAt && (
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
              <IconClock className="size-4" />
              {t(e.status === "TRIAL" ? "trialUntil" : "until", { date: date(e.endsAt, locale) })}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Meter
          icon={IconLockOpen}
          label={t("contacts")}
          used={e.unlocksUsed}
          limit={e.unlocksQuota}
          packs={packCredits(e, "CONTACT")}
          hint={
            e.unlocksRemaining === 0
              ? t("contactsUsedUp")
              : renews
          }
        />
        <Meter
          icon={IconFileText}
          label={t("offers")}
          used={offersUsed(e)}
          limit={e.activeOffersLimit}
          packs={packCredits(e, "OFFER")}
          hint={renews}
        />
        {e.cvQuota !== 0 && (
          <Meter icon={IconFileSearch} label={t("cv")} used={e.cvUsed} limit={e.cvQuota} packs={packCredits(e, "CV")} hint={renews} />
        )}
        {/* Absent from a backend older than AI writing. */}
        {e.offerDraftsQuota !== undefined && e.offerDraftsQuota !== 0 && (
          <Meter
            icon={IconWand}
            label={t("drafts")}
            used={
              e.offerDraftsQuota === null
                ? 0
                : e.offerDraftsQuota - (planShare(e.offerDraftsRemaining, packCredits(e, "OFFER_DRAFT")) ?? 0)
            }
            limit={e.offerDraftsQuota}
            packs={packCredits(e, "OFFER_DRAFT")}
            hint={renews}
          />
        )}
        {/* « Vérifier l'identité »: absent from an older backend; one never answered is given back. */}
        {e.identityChecksQuota !== undefined && e.identityChecksQuota !== 0 && (
          <Meter icon={IconId} label={t("identityChecks")} used={e.identityChecksUsed ?? 0} limit={e.identityChecksQuota} hint={renews} />
        )}
        {/* « Test pratique »: one never started before its date is given back. */}
        {e.testsQuota !== undefined && e.testsQuota !== 0 && (
          <Meter icon={IconClipboardCheck} label={t("tests")} used={e.testsUsed ?? 0} limit={e.testsQuota} hint={renews} />
        )}
        {/* Added this period, like the offers: a new period frees them, the team stays. */}
        {e.adminsLimit !== undefined && e.adminsLimit !== 0 && (
          <Meter icon={IconShieldCheck} label={t("admins")} used={e.admins ?? 0} limit={e.adminsLimit} hint={<TeamHint />} />
        )}
        {e.recruitersLimit !== undefined && e.recruitersLimit !== 0 && (
          <Meter icon={IconUserCheck} label={t("recruiters")} used={e.recruiters ?? 0} limit={e.recruitersLimit} hint={<TeamHint />} />
        )}
        {e.reviewersLimit !== undefined && e.reviewersLimit !== 0 && (
          <Meter icon={IconUserSearch} label={t("reviewers")} used={e.reviewers ?? 0} limit={e.reviewersLimit} hint={<TeamHint />} />
        )}
      </div>

      {(e.includesPreselection || e.priorityVisibility || e.linkedinPosting || e.hrExports || e.videoInterviews) && (
        <ul className="flex flex-wrap gap-2">
          {e.includesPreselection && <Feature>{ts("lines.search")}</Feature>}
          {e.priorityVisibility && <Feature>{ts("lines.priority")}</Feature>}
          {e.linkedinPosting && <Feature>{ts("lines.linkedin")}</Feature>}
          {e.videoInterviews && <Feature>{ts("lines.visio")}</Feature>}
          {e.hrExports && <Feature>{ts("lines.hrExports")}</Feature>}
        </ul>
      )}

      {data.upcoming.length > 0 && <UpcomingPeriods upcoming={data.upcoming} history={data.history} entitlements={e} focused={focused} />}
    </section>
  );
}

/**
 * What the running period still has, in words, for the « start now » warning.
 * The packs are not lost: they go on with the next plan.
 */
/** « 10 jours », « 1 jour »: what a paused period keeps. */
function pausedDays(p: SubscriptionPeriod): number {
  return Math.max(1, Math.ceil((Date.parse(p.endsAt) - Date.now()) / 86_400_000));
}

function leftover(e: MySubscription["entitlements"], t: SubT): string[] {
  const out: string[] = [];
  const unlocks = planShare(e.unlocksRemaining, packCredits(e, "CONTACT"));
  const cv = planShare(e.cvRemaining, packCredits(e, "CV"));
  const drafts = planShare(e.offerDraftsRemaining, packCredits(e, "OFFER_DRAFT"));
  const offers = planShare(e.offersRemaining, packCredits(e, "OFFER"));
  if (unlocks) out.push(t("upcoming.left.contacts", { count: unlocks }));
  if (cv) out.push(t("upcoming.left.cv", { count: cv }));
  if (drafts) out.push(t("upcoming.left.drafts", { count: drafts }));
  if (offers) out.push(t("upcoming.left.offers", { count: offers }));
  if (e.endsAt) {
    const days = Math.ceil((new Date(e.endsAt).getTime() - Date.now()) / 86_400_000);
    if (days > 0) out.push(t("upcoming.left.days", { count: days }));
  }
  return out;
}

/**
 * The periods already paid that follow the running one. The very next one
 * can start today, when the business cannot wait: the running period then
 * ends now, and what it had left is lost.
 */
function UpcomingPeriods({
  upcoming,
  history,
  entitlements,
  focused,
}: Readonly<{
  upcoming: SubscriptionPeriod[];
  history: SubscriptionPeriod[];
  entitlements: MySubscription["entitlements"];
  focused: string | null;
}>) {
  const queryClient = useQueryClient();
  const t = useTranslations("subscription.upcoming");
  const ts = useTranslations("subscription");
  const whyNot = useWhyNot();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  const [confirm, setConfirm] = useState<SubscriptionPeriod | null>(null);
  const start = useMutation({
    mutationFn: (id: string) => startPeriodNow(id),
    onSuccess: (period) => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      toast.success(t("started", { plan: period.planName, date: date(period.endsAt, locale) }));
    },
    onError: (err) => toast.error(friendlyError(err, t("startFailed"))),
  });
  const lost = leftover(entitlements, ts);
  // The running period (it ends when the plan does), when Rabotka granted it:
  // paused by a start, not lost.
  const gifted =
    history.find((p) => p.granted && !p.paid && p.status === "ACTIVE" && p.endsAt === entitlements.endsAt) ?? null;
  // Soonest first, whatever order they come in: only the first one can be
  // started now (the server refuses the others).
  const queued = [...upcoming].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return (
    <div className="space-y-2">
      <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">{t("heading")}</p>
      {queued.map((p, i) => (
        <div
          key={p.id}
          id={`periode-${p.id}`}
          className={cn(
            "flex scroll-mt-24 flex-wrap items-start gap-4 rounded-2xl bg-page p-4 sm:items-center",
            focused === `periode-${p.id}` && "ring-2 ring-whatsapp-dark",
          )}
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-card">
            <IconCalendarRepeat className="size-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{p.planName}</p>
              {(p.paid || p.granted) && (
                <span className="rounded-full bg-chip-green px-2.5 py-0.5 font-medium text-chip-green-foreground text-xs">
                  {p.paid ? t("paid") : t("granted")}
                </span>
              )}
            </div>
            <p className="text-muted-foreground text-sm">
              {t("range", { start: date(p.startsAt, locale), end: date(p.endsAt, locale), first: i === 0 ? "yes" : "no" })}
            </p>
          </div>
          {i === 0 && (
            <button
              type="button"
              onClick={() => setConfirm(p)}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 font-medium text-sm text-white hover:bg-ink/90"
            >
              <IconPlayerPlay className="size-4" />
              {t("startNow")}
            </button>
          )}
        </div>
      ))}

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && !start.isPending && setConfirm(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
          {confirm && (
            <div className="space-y-5 p-6">
              <div className="space-y-1">
                <DialogTitle className="font-semibold text-xl">{t("confirmTitle", { plan: confirm.planName })}</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm">
                  {t("confirmText", { plan: confirm.planName, length: confirm.billingPeriod })}
                </DialogDescription>
              </div>
              {gifted ? (
                // A plan Rabotka granted is paused, not lost: its days come back after.
                <div className="space-y-2 rounded-2xl bg-chip-green/60 p-4 text-chip-green-foreground text-sm">
                  <p className="font-medium">{t("pausedTitle", { plan: gifted.planName })}</p>
                  <p>{t("pausedText", { days: pausedDays(gifted), plan: confirm.planName })}</p>
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl bg-chip-amber/60 p-4 text-chip-amber-foreground text-sm">
                  <p className="font-medium">{t("stopsToday")}</p>
                  {lost.length > 0 ? (
                    <p>{t("lost", { list: lost.join(", ") })}</p>
                  ) : (
                    <p>{t("nothingLeft")}</p>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={start.isPending}
                  title={whyNot([start.isPending, "wait"])}
                  onClick={() => setConfirm(null)}
                  className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  disabled={start.isPending}
                  title={whyNot([start.isPending, "wait"])}
                  onClick={() => start.mutate(confirm.id)}
                  className="inline-flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-60"
                >
                  {start.isPending && <Loader className="size-4 animate-spin" />}
                  {t("startNow")}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** « Analyse de CV » as a plan line; nothing when the plan leaves it out. */
export function cvLine(plan: BusinessPlan, t: SubT): string | null {
  if (plan.cvScreeningsPerPeriod === 0) return null;
  return plan.cvScreeningsPerPeriod === null ? t("lines.cvUnlimited") : t("lines.cvIncluded", { count: plan.cvScreeningsPerPeriod });
}

/** Team places are a team size: the people in it now, invited or active. Leaving frees one. */
function TeamHint() {
  const t = useTranslations("subscription.current");
  return t.rich("teamHint", {
    link: (chunks) => (
      <Link href="/espace/equipe" className="font-medium text-foreground underline underline-offset-2">
        {chunks}
      </Link>
    ),
  });
}

function Meter({
  icon: Icon,
  label,
  used,
  limit,
  packs = 0,
  hint,
}: Readonly<{
  icon: typeof IconLockOpen;
  label: string;
  used: number;
  limit: number | null;
  /** Left in the packs bought, used once the plan's are: shown beside the plan's count. */
  packs?: number;
  hint?: React.ReactNode;
}>) {
  const t = useTranslations("subscription.current");
  const pct = limit === null || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="space-y-3 rounded-2xl bg-page p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-medium text-sm">
          <Icon className="size-4" />
          {label}
        </span>
        <span className="shrink-0 whitespace-nowrap text-sm tabular-nums">{limit === null ? t("unlimited", { used }) : `${used} / ${limit}`}</span>
      </div>
      {limit !== null && (
        <div className="h-2 overflow-hidden rounded-full bg-card">
          <div className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : "bg-ink")} style={{ width: `${pct}%` }} />
        </div>
      )}
      {packs > 0 && limit !== null && (
        <p className="inline-flex rounded-full bg-brand-lime/50 px-2.5 py-0.5 font-medium text-[#0f2414] text-xs">
          {t("fromPacks", { count: packs })}
        </p>
      )}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

function Feature({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-sm">
      <IconCheck className="size-4 text-whatsapp-dark" />
      {children}
    </li>
  );
}

function PlanChooser({ data, focused = false }: Readonly<{ data: MySubscription; focused?: boolean }>) {
  const router = useRouter();
  const t = useTranslations("subscription.chooser");
  const ts = useTranslations("subscription");
  const whyNot = useWhyNot();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  // In the organisation's country's currency (dollars in the DRC), as the
  // backend converts it: every plan's price, both periods, in one request.
  const { price: priceLabel } = useDisplayCurrency(data.plans.flatMap((p) => [p.monthlyPriceFcfa, p.annualPriceFcfa]));
  const current = data.entitlements.status === "ACTIVE" ? data.entitlements.plan?.id : null;
  // How the running plan is billed: the switch opens on it, and the plan is
  // « Votre formule » on that side only.
  const runningPeriod = current ? runningBillingPeriod(data.history) : null;
  const [period, setPeriod] = useState<Period>(runningPeriod ?? "MONTHLY");
  const currentPlan = data.plans.find((p) => p.id === current) ?? null;
  // Where a queued period would start: after the running one and anything already paid.
  const lastEnd = [data.entitlements.endsAt, ...data.upcoming.map((p) => p.endsAt)]
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  const scheduled = new Set(data.upcoming.map((p) => p.planName));
  const featured = data.entitlements.status === "ACTIVE" ? null : featuredPlanId(data.plans);

  const buy = useMutation({
    mutationFn: (plan: BusinessPlan) => subscribeToPlan(plan.id, period),
    onSuccess: ({ token }) => router.push(`/espace/payer/${token}`),
    onError: (err) => toast.error(friendlyError(err, ts("page.payFailed"))),
  });

  if (data.plans.length === 0) return null;
  return (
    <section id="formules" className={cn("scroll-mt-24 space-y-5 rounded-3xl", focused && "ring-2 ring-whatsapp-dark ring-offset-8 ring-offset-page")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-semibold text-xl">{current ? t("titleRenew") : t("titleChoose")}</h2>
          <p className="text-muted-foreground text-sm">
            {current
              ? t("textRenew")
              : t("textChoose")}
          </p>
        </div>
        <div role="radiogroup" aria-label={t("period")} className="inline-flex rounded-full bg-card p-1">
          {(
            [
              ["MONTHLY", t("monthly")],
              ["ANNUAL", t("annual")],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={period === value}
              onClick={() => setPeriod(value)}
              className={cn(
                "h-10 rounded-full px-5 font-medium text-sm transition-colors",
                period === value ? "bg-ink text-white" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.plans.map((plan) => {
          const price = period === "ANNUAL" ? plan.annualPriceFcfa : plan.monthlyPriceFcfa;
          const isCurrent = plan.id === current && (!runningPeriod || period === runningPeriod);
          // The same plan, billed the other way: it takes over when the running period ends.
          const switching = plan.id === current && !isCurrent;
          const change = !currentPlan || plan.id === current ? null : plan.monthlyPriceFcfa > currentPlan.monthlyPriceFcfa ? "up" : "down";
          // When a queued period starts: after the running one, or after those already paid.
          const after = data.upcoming.length > 0 ? "paid" : "running";
          // French elides « de » before a vowel (« d'Essentiel »); English names the plan as is.
          const named = (name: string) => (locale === "fr" ? de(name) : name);
          const when = data.entitlements.status === "TRIAL"
            ? t("whenTrial")
            : isCurrent
            ? lastEnd && t("whenRenew", { date: date(lastEnd, locale), after })
            : switching
            ? lastEnd && t("whenSwitch", { period, date: date(lastEnd, locale), after })
            : change === "up"
              ? t("whenUp", { from: named(currentPlan?.name ?? ""), to: named(plan.name) })
              : change === "down"
                ? lastEnd && t("whenDown", { date: date(lastEnd, locale), after })
                : null;
          const pending = buy.isPending && buy.variables?.id === plan.id;
          const isFeatured = plan.id === featured;
          return (
            <article
              key={plan.id}
              // The plan running now stands out whichever period the toggle shows.
              className={cn("flex flex-col gap-5 rounded-3xl bg-card p-6", (isCurrent || switching || isFeatured) && "ring-2 ring-ink")}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-semibold text-lg">
                    {plan.name}
                    {plan.custom && (
                      <span className="rounded-full bg-chip-violet px-2.5 py-1 font-medium text-chip-violet-foreground text-xs">
                        {t("custom")}
                      </span>
                    )}
                  </h3>
                  {isCurrent ? (
                    <span className="rounded-full bg-chip-green px-2.5 py-1 font-medium text-chip-green-foreground text-xs">
                      {t("yours")}
                    </span>
                  ) : switching ? (
                    <span className="rounded-full bg-chip-green px-2.5 py-1 font-medium text-chip-green-foreground text-xs">
                      {t("yoursIn", { period: runningPeriod ?? "MONTHLY" })}
                    </span>
                  ) : scheduled.has(plan.name) ? (
                    <span className="rounded-full bg-page px-2.5 py-1 font-medium text-muted-foreground text-xs">{t("scheduled")}</span>
                  ) : (
                    isFeatured && (
                      <span className="rounded-full bg-brand-lime px-2.5 py-1 font-medium text-[#0f2414] text-xs">{t("featured")}</span>
                    )
                  )}
                </div>
                {plan.description && <p className="text-muted-foreground text-sm">{plan.description}</p>}
              </div>
              <div className="flex items-end gap-1.5">
                {/* A skeleton until the currency is known: no FCFA flashing into dollars. */}
                {priceLabel(price) ? (
                  <span className="font-semibold text-3xl tracking-tight">{priceLabel(price)}</span>
                ) : (
                  <Bone className="mb-0.5 h-8 w-28" />
                )}
                <span className="mb-1 text-muted-foreground text-sm">{t("per", { period })}</span>
              </div>
              <ul className="flex-1 space-y-2.5 text-sm">
                <PlanLine>
                  {plan.unlocksPerPeriod === null
                    ? ts("lines.contactsUnlimited")
                    : ts("lines.contactsIncluded", { count: plan.unlocksPerPeriod })}
                </PlanLine>
                <PlanLine>
                  {offersPerPeriodLabel(plan.activeOffersLimit, ts)}
                </PlanLine>
                {cvLine(plan, ts) && <PlanLine>{cvLine(plan, ts)}</PlanLine>}
                {teamLine(plan, ts) && <PlanLine>{teamLine(plan, ts)}</PlanLine>}
                {plan.includesPreselection && <PlanLine>{ts("lines.search")}</PlanLine>}
                {plan.priorityVisibility && <PlanLine>{ts("lines.priority")}</PlanLine>}
                {plan.linkedinPosting && <PlanLine>{ts("lines.linkedin")}</PlanLine>}
                {plan.videoInterviews && <PlanLine>{ts("lines.visio")}</PlanLine>}
                {plan.hrExports && <PlanLine>{ts("lines.hrExports")}</PlanLine>}
              </ul>
              {when && <p className="text-muted-foreground text-xs">{when}</p>}
              <button
                type="button"
                onClick={() => buy.mutate(plan)}
                disabled={buy.isPending || price <= 0}
                title={whyNot([buy.isPending, "wait"], [price <= 0, { say: t("notForSale") }])}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-medium text-[15px] text-white transition-colors hover:bg-ink/90 disabled:opacity-60"
              >
                {pending ? <Loader className="size-5 animate-spin text-white" /> : isCurrent ? t("renew") : switching ? (period === "ANNUAL" ? t("toAnnual") : t("toMonthly")) : change === "up" ? t("upgrade", { plan: plan.name }) : change === "down" ? t("schedule") : t("choose")}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function PlanLine({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <li className="flex items-start gap-2">
      <IconCheck className="mt-0.5 size-4 shrink-0 text-whatsapp-dark" />
      <span>{children}</span>
    </li>
  );
}
