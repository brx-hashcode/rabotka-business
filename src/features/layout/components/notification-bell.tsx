"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconBell, IconChecks } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";

import { Popover, PopoverContent, PopoverTrigger } from "#/components/ui/popover";
import { Bone } from "#/components/page-skeletons";
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationsKey,
  timeAgo,
  type AppNotification,
  type NotificationPage,
} from "#/lib/api/notification-controller";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { englishHref } from "#/lib/legacy-urls";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";
import { notificationLook } from "../notification-look";
import { useNotificationsSocket } from "../use-notifications-socket";
import { pollEvery } from "../socket-status";

const PAGE = 20;

/**
 * The bell: the unread count (pushed live, and refreshed every minute) and the
 * latest notifications, grouped by day. A notification opens the page it is
 * about when that page is in this space.
 */
export function NotificationBell() {
  const router = useRouter();
  const t = useTranslations();
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  useNotificationsSocket();
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const unread = useQuery({
    queryKey: [...notificationsKey, "unread"],
    queryFn: getUnreadCount,
    refetchInterval: () => pollEvery(60_000, 300_000),
  });
  const feed = useQuery({
    queryKey: [...notificationsKey, "list", limit],
    queryFn: () => listNotifications(limit),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationsKey });
  // Read in the cache first (the dot and the badge go at once), the server
  // after; the refresh puts it right either way. `null`: all of them.
  const showRead = (id: string | null) => {
    const now = new Date().toISOString();
    queryClient.setQueriesData<NotificationPage>({ queryKey: [...notificationsKey, "list"] }, (page) =>
      page && {
        ...page,
        items: page.items.map((n) => (!n.readAt && (id === null || n.id === id) ? { ...n, readAt: now } : n)),
        unreadCount: id === null ? 0 : Math.max(0, page.unreadCount - 1),
      },
    );
    queryClient.setQueryData<{ count: number }>([...notificationsKey, "unread"], (u) =>
      u && { count: id === null ? 0 : Math.max(0, u.count - 1) },
    );
  };
  const readAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: () => {
      void queryClient.cancelQueries({ queryKey: notificationsKey });
      showRead(null);
    },
    onSettled: refresh,
  });

  function openOne(n: AppNotification) {
    if (!n.readAt) {
      showRead(n.id);
      void markNotificationRead(n.id)
        .catch(() => undefined)
        .finally(() => void refresh());
    }
    const link = espaceLink(n.link);
    if (link) {
      setOpen(false);
      router.push(link);
    }
  }

  const count = unread.data?.count ?? 0;
  const items = feed.data?.items;
  const hasMore = !!feed.data && feed.data.total > feed.data.items.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={count > 0 ? t("layout.notifications.unreadLabel", { count }) : t("layout.notifications.title")}
        className="relative flex size-12 items-center justify-center rounded-2xl bg-card text-foreground transition-colors hover:bg-card/70"
      >
        <IconBell className="size-5" />
        {count > 0 && (
          <span className="absolute top-2 right-2 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-semibold text-[10px] text-white leading-4">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border-0 bg-card shadow-soft before:hidden [&>[data-slot=popover-viewport]]:p-0"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-lg">{t("layout.notifications.title")}</p>
            {count > 0 && (
              <span className="rounded-full bg-chip-green px-2 py-0.5 font-semibold text-chip-green-foreground text-xs tabular-nums">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </div>
          {count > 0 && (
            <button
              type="button"
              onClick={() => readAll.mutate()}
              disabled={readAll.isPending}
              title={whyNot([readAll.isPending, "wait"])}
              className="-mr-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-muted-foreground text-xs transition-colors hover:bg-page hover:text-foreground disabled:opacity-60"
            >
              <IconChecks className="size-4" />
              {t("layout.notifications.markAllRead")}
            </button>
          )}
        </div>
        <div className="max-h-[min(65svh,32rem)] overflow-y-auto overscroll-contain pb-2">
          <NotificationList items={items} loading={feed.isLoading} onOpen={openOne} />
          {hasMore && (
            <div className="px-4 pt-2">
              <button
                type="button"
                onClick={() => setLimit((l) => l + PAGE)}
                disabled={feed.isFetching}
                title={whyNot([feed.isFetching, "loading"])}
                className="w-full rounded-full bg-page py-2.5 font-medium text-sm transition-colors hover:bg-page/70 disabled:opacity-60"
              >
                {feed.isFetching ? t("common.loading") : t("common.seeMore")}
              </button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The feed's rows, newest first, under the day they arrived. */
export function NotificationList({
  items,
  loading,
  onOpen,
  max,
}: Readonly<{
  items: AppNotification[] | undefined;
  loading: boolean;
  onOpen?: (n: AppNotification) => void;
  max?: number;
}>) {
  const t = useTranslations();
  if (loading) {
    return (
      <div role="status" aria-label={t("common.loading")} className="px-2 pt-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3 px-3 py-3">
            <Bone className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className="flex justify-between gap-4">
                <Bone className="h-4 w-1/2" />
                <Bone className="h-3 w-8" />
              </div>
              <Bone className="h-3 w-full" />
              <Bone className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (!items?.length) {
    return (
      <div className="flex flex-col items-center gap-2 px-8 pt-6 pb-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-page text-muted-foreground">
          <IconBell className="size-6" />
        </span>
        <p className="font-medium text-sm">{t("layout.notifications.empty")}</p>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("layout.notifications.emptyHint")}
        </p>
      </div>
    );
  }
  return groupByDay(items.slice(0, max)).map(([day, rows]) => (
    <section key={day}>
      <h3 className="sticky top-0 z-10 bg-card px-5 pt-3 pb-1.5 font-medium text-muted-foreground text-xs">{t(`common.time.${day}`)}</h3>
      <ul className="px-2">
        {rows.map((n) => (
          <li key={n.id}>
            <Row n={n} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  ));
}

function Row({ n, onOpen }: Readonly<{ n: AppNotification; onOpen?: (n: AppNotification) => void }>) {
  const { icon: Icon, tone } = notificationLook(n.type, n.title);
  const unread = !n.readAt;
  const t = useTranslations();
  const locale = useLocale();
  return (
    <button
      type="button"
      onClick={() => onOpen?.(n)}
      className="flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-page focus-visible:bg-page focus-visible:outline-none"
    >
      <span className="relative shrink-0">
        <span className={cn("flex size-11 items-center justify-center rounded-2xl", tone)}>
          <Icon className="size-5" stroke={1.75} />
        </span>
        {unread && (
          <span aria-label={t("layout.notifications.unread")} className="absolute -top-1 -right-1 size-3 rounded-full bg-whatsapp ring-2 ring-card" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className={cn("min-w-0 text-sm leading-snug", unread ? "font-semibold text-foreground" : "font-medium text-foreground/80")}>
            {n.title}
          </span>
          <span
            className={cn("shrink-0 text-[11px] tabular-nums", unread ? "font-medium text-whatsapp-dark" : "text-muted-foreground")}
            title={timeAgo(n.createdAt, locale)}
          >
            {shortAgo(n.createdAt, locale) ?? t("common.time.justNow")}
          </span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] text-muted-foreground leading-snug">{n.body}</span>
      </span>
    </button>
  );
}

export type DayGroup = "today" | "yesterday" | "thisWeek" | "older";

/** Today, yesterday, this week, older (keys of `common.time`), in feed order. */
export function groupByDay<T extends { createdAt: string }>(list: T[], now = new Date()): [DayGroup, T[]][] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const day = 86_400_000;
  const label = (iso: string): DayGroup => {
    const t = new Date(iso).getTime();
    if (t >= start.getTime()) return "today";
    if (t >= start.getTime() - day) return "yesterday";
    if (t >= start.getTime() - 6 * day) return "thisWeek";
    return "older";
  };
  const groups = new Map<DayGroup, T[]>();
  for (const n of list) {
    const key = label(n.createdAt);
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  return [...groups];
}

/**
 * « 5 min », « 7 h », « 2 j » (5 mins, 7 hrs, 2 days), then the date: short
 * enough to sit beside the title. Null under a minute: « À l'instant ».
 */
export function shortAgo(iso: string, locale: Locale = "fr", now = Date.now()): string | null {
  const date = new Date(iso);
  const unit = (n: number, u: "minute" | "hour" | "day") =>
    new Intl.NumberFormat(INTL_LOCALE[locale], { style: "unit", unit: u, unitDisplay: "short" }).format(n);
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return unit(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return unit(hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 7) return unit(days, "day");
  return date.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short" });
}

/**
 * Where a notification opens in the space. Business notifications point into
 * `/app` (those stored before 2026-12-09 into `/espace`, renamed here); the
 * employer ones carry the client app's paths (`/candidatures/:applicationId`,
 * `/missions/:offerId`, `/discussions/:id`, `/claims/:id`…), each sent to the
 * same page here. A notice about one candidature opens its offer on it
 * (`/app/jobs/:id?application=`) when the link names the offer (`?offre=` on
 * a new application, or a mission path); otherwise Candidatures, which
 * forwards to the offer once it finds it. Anything else has no page in the
 * space.
 */
export function espaceLink(link: string | null | undefined): string | null {
  if (!link) return null;
  const under = (root: string) => link === root || link.startsWith(`${root}/`) || link.startsWith(`${root}?`);
  if (under("/espace")) return englishHref(link);
  if (under("/app")) return link;
  const [path, query] = link.split("?");
  const [, root, id] = path.split("/");
  const params = new URLSearchParams(query);
  const offerOn = (offerId: string, applicationId: string) =>
    `/app/jobs/${encodeURIComponent(offerId)}?application=${encodeURIComponent(applicationId)}`;
  const candidature = params.get("candidature") ?? params.get("application");
  if (candidature) {
    return id && ["missions", "job-offers", "offres"].includes(root)
      ? offerOn(id, candidature)
      : `/app/applications?application=${encodeURIComponent(candidature)}`;
  }
  switch (root) {
    case "candidatures": {
      const offre = params.get("offre");
      if (id && offre) return offerOn(offre, id);
      return id ? `/app/applications?application=${encodeURIComponent(id)}` : "/app/applications";
    }
    case "missions":
    case "job-offers":
    case "offres":
      return id ? `/app/jobs/${encodeURIComponent(id)}` : "/app/jobs";
    case "discussions":
      return id ? `/app/messages/${encodeURIComponent(id)}` : "/app/messages";
    case "claims":
      if (id === "new") return "/app/claims/new";
      return id ? `/app/claims/${encodeURIComponent(id)}` : "/app/claims";
    case "profile":
      return "/app/organization";
    default:
      return null;
  }
}
