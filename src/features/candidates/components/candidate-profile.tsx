"use client";

import { useTradeName } from "#/lib/api/use-trade-name";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { IconArrowLeft, IconBrandLinkedinFilled, IconBriefcase, IconFileText, IconMapPin, IconPhoto, IconStarFilled, IconZoomIn } from "@tabler/icons-react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Skeleton } from "#/components/ui/skeleton";
import { ProfileSkeleton } from "#/components/page-skeletons";
import { getCandidate, getCandidateCv, getCandidatePortfolio } from "#/lib/api/candidate-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { ImageGallerySheet } from "#/components/image-gallery-sheet";
import { KeepButton } from "#/features/talents/components/keep-button";
import { CandidateCvSection, candidateCvKey } from "./candidate-cv";
import { MessageButton } from "./message-button";
import { ReachButton } from "./reach-button";
import { SafeImage } from "#/components/safe-image";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { formatRating } from "#/i18n/format";
import { cn, getInitials } from "#/lib/utils";

/**
 * A worker as an employer may see them, entirely in the space: who they are,
 * their trades and track record, and their realisations. Never a way to reach
 * them — no phone, no email, no address (only the city): that is what a
 * contact unlock sells.
 */
/**
 * `asPage`: the page's own heading (h1), and two columns as the other detail
 * pages — who they are on the left, their figures and trades beside. In the
 * dialog it stays one column and a section title.
 */
export function CandidateProfile({ workerId, asPage }: Readonly<{ workerId: string; asPage?: boolean }>) {
  const Title = asPage ? "h1" : "h2";
  const t = useTranslations("candidates.profile");
  const tLinkedin = useTranslations("candidates.linkedin");
  const trade = useTradeName();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  // The search's country filter, when the profile was opened from a search
  // abroad: reaching the worker needs it (CandidateCard).
  const country = useSearchParams().get("country");
  const date = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { month: "long", year: "numeric" });
  const { data: c, isLoading, error } = useQuery({
    queryKey: ["candidate", workerId],
    queryFn: () => getCandidate(workerId),
  });
  const portfolio = useQuery({
    queryKey: ["candidate-portfolio", c?.portfolioSlug],
    queryFn: () => getCandidatePortfolio(c!.portfolioSlug!),
    enabled: !!c?.portfolioSlug,
  });
  // Same key as CandidateCvSection: one request, and the section's own state.
  const cvQuery = useQuery({
    queryKey: candidateCvKey(workerId),
    queryFn: () => getCandidateCv(workerId),
  });
  const [viewer, setViewer] = useState<{ images: string[]; index: number; title: string } | null>(null);

  if (isLoading) {
    if (asPage) return <ProfileSkeleton />;
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-2xl" />
          <Skeleton className="h-8 w-1/2 rounded-xl" />
        </div>
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }
  if (!c) {
    const message = friendlyError(error, t("unavailable"));
    if (asPage) return <p className="rounded-3xl bg-card p-6 text-muted-foreground">{message}</p>;
    return <p className="py-10 text-center text-muted-foreground">{message}</p>;
  }

  const name = `${c.firstName} ${c.lastName}`.trim();
  const items = portfolio.data?.portfolio ?? [];
  const location = portfolio.data?.location;

  const header = (
    <>
      <div className="flex items-start gap-4 sm:gap-5">
        {/* The photo opens large, in the same viewer as the « Réalisations ». */}
        {c.avatarUrl ? (
          <button
            type="button"
            onClick={() => setViewer({ images: [c.avatarUrl as string], index: 0, title: name })}
            aria-label={t("photoOf", { name })}
            className="group relative shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar className={cn("rounded-2xl", asPage ? "size-20 sm:size-24" : "size-20")}>
              <AvatarImage src={c.avatarUrl} alt="" className="object-cover transition-transform duration-200 group-hover:scale-105" />
              <AvatarFallback className="rounded-2xl bg-brand-lime font-semibold text-[#0f2414] text-xl">
                {getInitials(name)}
              </AvatarFallback>
            </Avatar>
            <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/35 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <IconZoomIn className="size-6" />
            </span>
          </button>
        ) : (
          <Avatar className={cn("rounded-2xl", asPage ? "size-20 sm:size-24" : "size-20")}>
            <AvatarFallback className="rounded-2xl bg-brand-lime font-semibold text-[#0f2414] text-xl">
              {getInitials(name)}
            </AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          {/* The name, and right after it what speaks for them. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Title className={cn("min-w-0 break-words font-semibold tracking-tight", asPage ? "text-3xl" : "text-2xl")}>
              {name}
            </Title>
            {/* As the client app: only when verified — a pending or refused
                review is never shown to employers. */}
            {c.isVerified && (
              <span className="inline-flex h-7 items-center gap-1 rounded-full bg-whatsapp/10 px-2.5 font-medium text-whatsapp-dark text-xs dark:text-whatsapp">
                <BadgeCheck className="size-3.5" />
                {t("verified")}
              </span>
            )}
            {c.hasLinkedin && (
              <span
                title={tLinkedin("has")}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#0a66c2]/10 px-2.5 font-medium text-[#0a66c2] text-xs dark:bg-[#70b5f9]/15 dark:text-[#70b5f9]"
              >
                <IconBrandLinkedinFilled className="size-3.5" />
                {tLinkedin("badge")}
              </span>
            )}
          </div>
          {(c.categoryName || location) && (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
              {c.categoryName && (
                <span className="inline-flex items-center gap-1.5">
                  <IconBriefcase className="size-4 shrink-0" />
                  {trade(c.categoryName)}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <IconMapPin className="size-4 shrink-0" />
                  {location}
                </span>
              )}
            </p>
          )}
        </div>
        <KeepButton workerId={workerId} name={name} className="size-10 self-start bg-page" />
      </div>
    </>
  );
  // Reaching them, from the profile as from the card: « Contact » once
  // obtained, and a moderated message, which needs no contact.
  const reach = (
    <div className="flex flex-col gap-3 sm:flex-row">
      <MessageButton workerId={workerId} name={name} />
      <ReachButton workerId={workerId} name={name} country={country} />
    </div>
  );
  const figures = (
    <>
      <Figure label={t("reliability")} value={c.reliabilityScore === null ? "—" : `${c.reliabilityScore}/100`} />
      <Figure
        label={t("rating", { count: c.ratingCount })}
        value={
          c.ratingAvg === null ? (
            "—"
          ) : (
            <span className="inline-flex items-center gap-1">
              {formatRating(c.ratingAvg, locale as Locale)}
              <IconStarFilled className="size-4 text-amber-400" />
            </span>
          )
        }
      />
      <Figure label={t("completed")} value={String(c.completedMissions)} />
    </>
  );
  const trades = c.categoryNames.length > 0 && (
    <section className="space-y-2">
      <h3 className="font-medium text-sm">{t("trades")}</h3>
      <div className="flex flex-wrap gap-2">
        {c.categoryNames.map((n) => (
          <span key={n} className="rounded-full bg-page px-3 py-1.5 text-sm">
            {trade(n)}
          </span>
        ))}
      </div>
    </section>
  );
  const presentation = c.description && (
    <section className="space-y-2">
      <h3 className="font-medium text-sm">{t("presentation")}</h3>
      <p className="whitespace-pre-line text-muted-foreground leading-relaxed">{c.description}</p>
    </section>
  );
  // An empty CV or realisations section is not drawn as a grey block of
  // "nothing here": both go into one quiet line at the end (`missing`).
  const noCv = !cvQuery.isLoading && !cvQuery.data?.cv;
  const noRealisations = !(portfolio.isLoading && c.portfolioSlug) && items.length === 0;
  const ownCv = !noCv && <CandidateCvSection workerId={workerId} name={name} />;
  const missing = (noCv || noRealisations) && (
    <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
      <span>{t("missing")}</span>
      {noCv && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1">
          <IconFileText className="size-4" />
          {t("missingCv")}
        </span>
      )}
      {noRealisations && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-page px-3 py-1">
          <IconPhoto className="size-4" />
          {t("missingRealisations")}
        </span>
      )}
    </div>
  );
  const realisations = !noRealisations && (
    <section className="space-y-3">
      <h3 className="font-medium text-sm">{t("realisations", { count: items.length > 0 ? String(items.length) : "none" })}</h3>
      {portfolio.isLoading && c.portfolioSlug ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-square rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const urls = item.images.map((i) => i.imageUrl);
            return (
              <article key={item.id} className="space-y-2 rounded-2xl bg-page p-3">
                {urls.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {urls.map((url, index) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setViewer({ images: urls, index, title: t("realisation") })}
                        className="group relative aspect-square overflow-hidden rounded-xl bg-card"
                        aria-label={t("enlarge")}
                      >
                        <SafeImage
                          src={url}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                )}
                {item.description && <p className="px-1 text-sm">{item.description}</p>}
                <p className="px-1 text-muted-foreground text-xs">{date(item.createdAt)}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
  const gallery = viewer && (
    <ImageGallerySheet images={viewer.images} index={viewer.index} title={viewer.title} onClose={() => setViewer(null)} />
  );

  if (asPage) {
    return (
      <div className="space-y-6">
        {/* The way back, and the page's actions beside it. The name is the
            card's h1, next to the photo. */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href={country ? `/espace/recherche?country=${encodeURIComponent(country)}` : "/espace/recherche"}
            aria-label={t("back")}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-card pr-4 pl-3 font-medium text-muted-foreground text-sm transition-colors hover:text-foreground"
          >
            <IconArrowLeft className="size-4.5" />
            {t("find")}
          </Link>
          <div className="flex flex-wrap gap-3">
            <MessageButton workerId={workerId} name={name} className="h-12 flex-none px-6 text-[15px]" />
            <ReachButton workerId={workerId} name={name} country={country} className="h-12 flex-none px-6 text-[15px]" />
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
          <div className="min-w-0 space-y-8 rounded-3xl bg-card p-6 sm:p-8">
            {header}
            {presentation}
            {ownCv}
            {realisations}
            {missing}
          </div>
          <aside className="space-y-6 rounded-3xl bg-card p-6 lg:sticky lg:top-24">
            <section className="space-y-3">
              <h2 className="font-semibold text-lg">{t("brief")}</h2>
              <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">{figures}</div>
            </section>
            {trades}
          </aside>
        </div>
        {gallery}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {reach}
      <div className="grid grid-cols-3 gap-3">{figures}</div>
      {trades}
      {presentation}
      {ownCv}
      {realisations}
      {missing}
      {gallery}
    </div>
  );
}

function Figure({ label, value }: Readonly<{ label: string; value: React.ReactNode }>) {
  return (
    <div className="rounded-2xl bg-page p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="font-semibold text-lg">{value}</p>
    </div>
  );
}
