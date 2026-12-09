import {
  BookmarkSimpleIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CalendarCheckIcon,
  CalendarDotsIcon,
  ChatCircleDotsIcon,
  CreditCardIcon,
  FileMagnifyingGlassIcon,
  GlobeHemisphereWestIcon,
  LifebuoyIcon,
  MagnifyingGlassIcon,
  ReceiptIcon,
  SquaresFourIcon,
  UserListIcon,
  UsersThreeIcon,
  type Icon,
} from "@phosphor-icons/react";

import type { Messages } from "#/i18n/messages";

/** A key of `layout.nav` (src/i18n/messages/fr/layout.json). */
export type NavKey = keyof Messages["layout"]["nav"];

export type NavItem = {
  label: NavKey;
  href: string;
  /** Phosphor: duotone in the menu, filled on the page one is on. */
  icon: Icon;
  /** Shown greyed with « Bientôt » until the page exists. */
  soon?: boolean;
};

export type NavGroup = { title: NavKey | null; items: NavItem[] };

/**
 * The business space's pages, grouped as an employer works: the daily stops
 * first (dashboard, messages), then hiring (offer → candidatures → mission),
 * then people (search, kept profiles, CV analysis), then the account, and
 * help apart at the end. Pages not built yet are « Bientôt ».
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [
      { label: "dashboard", href: "/app", icon: SquaresFourIcon },
      { label: "messages", href: "/app/messages", icon: ChatCircleDotsIcon },
    ],
  },
  {
    title: "recruitment",
    items: [
      { label: "offers", href: "/app/jobs", icon: BriefcaseIcon },
      { label: "careersPage", href: "/app/careers-page", icon: GlobeHemisphereWestIcon },
      { label: "applications", href: "/app/applications", icon: UserListIcon },
      { label: "interviews", href: "/app/interviews", icon: CalendarDotsIcon },
      { label: "missions", href: "/app/missions", icon: CalendarCheckIcon },
    ],
  },
  {
    title: "profiles",
    items: [
      { label: "search", href: "/app/search", icon: MagnifyingGlassIcon },
      { label: "pool", href: "/app/talent-pool", icon: BookmarkSimpleIcon },
      { label: "cvAnalysis", href: "/app/cv-screening", icon: FileMagnifyingGlassIcon },
    ],
  },
  {
    title: "account",
    items: [
      { label: "organisation", href: "/app/organization", icon: BuildingsIcon },
      { label: "team", href: "/app/team", icon: UsersThreeIcon },
      { label: "subscription", href: "/app/subscription", icon: CreditCardIcon },
      { label: "invoices", href: "/app/invoices", icon: ReceiptIcon },
    ],
  },
  {
    title: null,
    items: [{ label: "help", href: "/app/claims", icon: LifebuoyIcon }],
  },
];

/** Every page, in sidebar order (also the ⌘K list). */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Whether `href` is the page shown (the dashboard only on its own path). */
export function isActive(pathname: string, href: string): boolean {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}
