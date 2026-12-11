"use client";

import { IconMenu2 } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

import { ThemeToggle } from "#/components/theme-toggle";

import { AccountMenu } from "./account-menu";
import { CommandSearch } from "./command-search";
import { NotificationBell } from "./notification-bell";

/**
 * The space's top bar: page search, theme, notifications, account.
 *
 * No hard bottom edge: the page scrolls up into it and fades out, through a
 * blur that weakens towards the bottom and the page colour going from solid
 * to clear.
 */
export function AppHeader({ onOpenMenu }: Readonly<{ onOpenMenu: () => void }>) {
  const t = useTranslations("layout.nav");
  return (
    <header className="sticky top-0 z-30">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-page from-35% via-page/70 to-transparent"
      />
      <div className="relative flex h-20 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={t("openMenu")}
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card lg:hidden"
        >
          <IconMenu2 className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <CommandSearch />
        </div>
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
        <NotificationBell />
        <AccountMenu />
      </div>
    </header>
  );
}
