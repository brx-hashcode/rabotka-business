"use client";

import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState, type ReactNode } from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { IconBrandLinkedin, IconBrandWhatsapp, IconChevronRight, IconMail, IconX } from "@tabler/icons-react";

import { getLinkedin, linkedinKey } from "#/lib/api/linkedin-controller";
import { listMailboxes, mailboxesKey } from "#/lib/api/mailbox-controller";
import { listWhatsappNumbers, whatsappNumbersKey } from "#/lib/api/whatsapp-numbers-controller";
import { cn } from "#/lib/utils";
import { OrganisationLinkedin } from "./organisation-linkedin";
import { OrganisationMailboxes } from "./organisation-mailboxes";
import { OrganisationWhatsapp } from "./organisation-whatsapp";

type Kind = "mail" | "whatsapp" | "linkedin";

type Row = { kind: Kind; icon: ReactNode; label: string; status: string; warn: boolean };

/**
 * Mailboxes, WhatsApp numbers and LinkedIn in one short card: a line each with
 * where it stands, and the full sections in a sheet. Each line shows only when
 * its own section would (same conditions), and the card not at all without one.
 */
export function OrganisationConnections() {
  const t = useTranslations("organisation.connections");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState<Kind | null>(null);
  // Stable, so it runs once when the sheet opens on the line clicked, not on
  // every render (a refetch after a disconnection must not scroll back).
  const scrollHere = useCallback((el: HTMLDivElement | null) => {
    el?.scrollIntoView({ block: "start" });
  }, []);

  // The same queries as the sections: one request each, shared.
  const mail = useQuery({ queryKey: mailboxesKey, queryFn: listMailboxes }).data;
  const whatsapp = useQuery({ queryKey: whatsappNumbersKey, queryFn: listWhatsappNumbers }).data;
  const linkedin = useQuery({ queryKey: linkedinKey, queryFn: getLinkedin }).data;

  const rows: Row[] = [];
  if (mail?.available) {
    const count = mail.mailboxes.length;
    const warn = mail.mailboxes.some((m) => m.expired);
    rows.push({
      kind: "mail",
      icon: <IconMail className="size-5" />,
      label: t("mail"),
      status: warn ? t("reconnect") : t("mailCount", { count }),
      warn,
    });
  }
  if (whatsapp?.available && whatsapp.limit !== 0) {
    const count = whatsapp.numbers.length;
    const warn = whatsapp.numbers.some((n) => n.expired);
    rows.push({
      kind: "whatsapp",
      icon: <IconBrandWhatsapp className="size-5" />,
      label: t("whatsapp"),
      status: warn ? t("reconnect") : t("whatsappCount", { count }),
      warn,
    });
  }
  if (linkedin?.available && !(linkedin.included === false && !linkedin.account)) {
    const account = linkedin.account;
    rows.push({
      kind: "linkedin",
      icon: <IconBrandLinkedin className="size-5" />,
      label: t("linkedin"),
      status: account ? (account.expired ? t("reconnect") : account.name) : t("notConnected"),
      warn: Boolean(account?.expired),
    });
  }
  if (rows.length === 0) return null;

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("text")}</p>
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <button
            key={row.kind}
            type="button"
            onClick={() => setOpen(row.kind)}
            className="group flex w-full min-w-0 items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-foreground">{row.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-sm">{row.label}</span>
              <span className={cn("block truncate text-xs", row.warn ? "text-chip-amber-foreground" : "text-muted-foreground")}>{row.status}</span>
            </span>
            <IconChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
          </button>
        ))}
      </div>

      <SheetPrimitive.Root open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetPrimitive.Portal>
          <SheetPrimitive.Overlay className="data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50" />
          <SheetPrimitive.Content
            aria-describedby={undefined}
            className="data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-page shadow-soft outline-none data-[state=closed]:duration-300 data-[state=open]:duration-500 sm:w-[min(32rem,92vw)]"
          >
            <header className="flex items-center gap-3 px-5 pt-5 pb-4 sm:px-6">
              <SheetPrimitive.Title className="min-w-0 flex-1 font-semibold text-lg leading-tight">{t("title")}</SheetPrimitive.Title>
              <SheetPrimitive.Close aria-label={tCommon("close")} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card hover:bg-card/70">
                <IconX className="size-4" />
              </SheetPrimitive.Close>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 sm:px-6">
              {/* The line clicked is scrolled to; the others stay a scroll away. */}
              <div ref={open === "mail" ? scrollHere : undefined}>
                <OrganisationMailboxes />
              </div>
              <div ref={open === "whatsapp" ? scrollHere : undefined}>
                <OrganisationWhatsapp />
              </div>
              <div ref={open === "linkedin" ? scrollHere : undefined}>
                <OrganisationLinkedin />
              </div>
            </div>
          </SheetPrimitive.Content>
        </SheetPrimitive.Portal>
      </SheetPrimitive.Root>
    </section>
  );
}
