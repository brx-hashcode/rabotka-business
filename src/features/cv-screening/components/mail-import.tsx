"use client";

import { useLocale, useTranslations } from "next-intl";
import { useWhyNot } from "#/lib/use-why-not";
import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Dialog as SheetPrimitive } from "radix-ui";
import { IconCheck, IconChevronRight, IconEye, IconMail, IconPlus, IconRefresh, IconSearch, IconShieldLock, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { ProviderTile } from "#/components/mail-provider-logos";
import { PreviewSheet, type PreviewKind } from "#/components/preview-sheet";
import { Input } from "#/components/ui/input";
import { INTL_LOCALE } from "#/i18n/config";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import {
  listMailboxes,
  listMailCvs,
  mailAttachmentUrl,
  mailboxesKey,
  type Mailbox,
  type Mailboxes,
} from "#/lib/api/mailbox-controller";
import { cn } from "#/lib/utils";
import { fromMailbox, initials, kindFromName, looksLikeCv, pickKey, togglePick, toPick, type MailFilePick, type MailPick } from "../mail-picks";
import { mailboxService, serviceLabel } from "../mail-services";
import { ConnectMailboxDialog } from "./connect-mailbox-dialog";
import { fileSize } from "./cv-bits";


const KIND_TILE = {
  pdf: { label: "pdf", tile: "bg-destructive/10 text-destructive" },
  docx: { label: "word", tile: "bg-chip-violet text-chip-violet-foreground" },
  image: { label: "photo", tile: "bg-chip-amber text-chip-amber-foreground" },
} as const;

/** Waits for the typing to settle before searching. */
function useDebounced<T>(value: T, ms = 400): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Room for another mailbox: the server's limit, counting only the ones read over IMAP. */
/**
 * The mailboxes « Analyse de CV » opens: one's own, and those shared with
 * the team — not a colleague's to reconnect, which only they can do.
 */
export function readableMailboxes(data: Mailboxes): Mailbox[] {
  return data.mailboxes.filter((b) => b.canRead && (b.mine || !b.expired));
}

/** Whether the plan leaves room for another mailbox (null: unlimited). */
export function canAddMailbox(data: Mailboxes): boolean {
  if (data.limit === null) return true;
  return data.mailboxes.filter((b) => b.provider === "imap").length < data.limit;
}

/**
 * The connect dialog, opened with `connect` (with the address it had, to
 * reconnect one); `dialog` is rendered by the caller.
 */
export function useConnectMailbox(onConnected: (mailbox: { id: string; email: string }) => void) {
  const [asked, setAsked] = useState<{ n: number; email?: string } | null>(null);
  return {
    connect: (email?: string) => setAsked((a) => ({ n: (a?.n ?? 0) + 1, email })),
    dialog: (
      <ConnectMailboxDialog
        // A fresh form each time it opens.
        key={asked?.n ?? 0}
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        email={asked?.email}
        onConnected={onConnected}
      />
    ),
  };
}

/**
 * « Ou importez-les depuis votre messagerie »: the connected mailbox opens its
 * mails; without one (or once its password is refused), the connect dialog.
 */
export function MailImport({
  picks,
  room,
  disabled,
  onChange,
}: Readonly<{
  picks: MailPick[];
  /** CVs the mails may bring: the analysis's room, less the files added. */
  room: number;
  disabled: boolean;
  onChange: (picks: MailPick[]) => void;
}>) {
  const t = useTranslations("cv.mail");
  const whyNot = useWhyNot();
  const boxes = useQuery({ queryKey: mailboxesKey, queryFn: listMailboxes, staleTime: 60_000 });
  const [openId, setOpenId] = useState<string | null>(null);
  // Once connected (the list is fresh by then), open its mails.
  const { connect, dialog } = useConnectMailbox((box) => setOpenId(box.id));

  const data = boxes.data;
  if (!data?.available) return null;
  const mine = readableMailboxes(data);
  const connected = mine.filter((b) => !b.expired);
  const open = mine.find((b) => b.id === openId);
  const canAdd = canAddMailbox(data);
  // Nothing to open and nothing to connect (the plan's mailboxes are taken).
  if (mine.length === 0 && !canAdd) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-muted-foreground text-xs">
        <span aria-hidden className="h-px flex-1 bg-page" />
        {t("orFromMail")}
        <span aria-hidden className="h-px flex-1 bg-page" />
      </div>
      {mine.length === 0 ? (
        <button
          type="button"
          disabled={disabled}
          title={whyNot([disabled, "wait"])}
          onClick={() => connect()}
          className="group flex w-full min-w-0 items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70 disabled:opacity-50"
        >
          <ProviderTile />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">{t("connectMailbox")}</span>
            <span className="block text-muted-foreground text-xs">{t("connectHint")}</span>
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
            <IconPlus className="size-4" />
          </span>
        </button>
      ) : (
        <div className="space-y-2">
          {mine.map((box) => {
            const count = picks.filter((p) => fromMailbox(p, box.id)).length;
            return (
              <button
                key={box.id}
                type="button"
                disabled={disabled}
                title={whyNot([disabled, "wait"])}
                onClick={() => (box.expired ? connect(box.email) : setOpenId(box.id))}
                className="group flex w-full min-w-0 items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70 disabled:opacity-50"
              >
                <ProviderTile service={mailboxService(box)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">{box.email}</span>
                  <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
                    {box.expired ? (
                      <span className="truncate text-chip-amber-foreground">{t("toReconnectShort")}</span>
                    ) : (
                      <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-whatsapp-dark" />
                        <span className="truncate">
                          {count > 0
                            ? t("picked", { count })
                            : box.connectedBy
                              ? t("sharedBy", { name: box.connectedBy })
                              : (serviceLabel(box) ?? t("mailbox"))}
                        </span>
                      </>
                    )}
                  </span>
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
                  {box.expired ? <IconRefresh className="size-4" /> : <IconChevronRight className="size-4" />}
                </span>
              </button>
            );
          })}
          {canAdd && (
            <button
              type="button"
              disabled={disabled}
              title={whyNot([disabled, "wait"])}
              onClick={() => connect()}
              className="inline-flex items-center gap-1.5 px-1 font-medium text-muted-foreground text-xs hover:text-foreground disabled:opacity-50"
            >
              <IconPlus className="size-3.5" />
              {t("addMailbox")}
            </button>
          )}
        </div>
      )}
      {dialog}

      {open && (
        <MailCvSheet
          key={open.id}
          mailbox={open}
          mailboxes={connected}
          open={openId !== null}
          onOpenChange={(next) => !next && setOpenId(null)}
          picks={picks}
          room={room}
          onDone={(next) => {
            onChange(next);
            setOpenId(null);
          }}
          onReconnect={() => {
            setOpenId(null);
            connect(open.email);
          }}
          canAdd={canAdd}
        />
      )}
    </div>
  );
}

/**
 * The recent mails of one mailbox that carry a CV, to tick. Nothing leaves the
 * mailbox until the analysis is started; then the server reads the ticked files.
 * With `action`, its button starts that itself (an offer's « Importer depuis
 * votre messagerie ») rather than handing the picks back to a form.
 */
export function MailCvSheet({
  mailbox: first,
  mailboxes = [],
  open,
  onOpenChange,
  picks,
  room,
  onDone,
  onReconnect,
  canAdd = false,
  action,
}: Readonly<{
  mailbox: Mailbox;
  /** The business's connected mailboxes: with several, tabs switch between them, the ticks kept. */
  mailboxes?: Mailbox[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  picks: MailPick[];
  room: number;
  onDone: (picks: MailPick[]) => void;
  onReconnect: () => void;
  /** « + » after the tabs: the plan has room for another mailbox. */
  canAdd?: boolean;
  action?: { label: (count: number) => string; pending: boolean };
}>) {
  const [currentId, setCurrentId] = useState(first.id);
  // « + » connects one over the sheet, which stays open (ticks, search); the
  // new mailbox's tab opens once the list has it.
  const { connect: addMailbox, dialog: addDialog } = useConnectMailbox((box) => setCurrentId(box.id));
  // The tabs, with « + » after them: shown with several mailboxes, or room for one more.
  const tabs = mailboxes.length > 1 || canAdd;
  const tabList = mailboxes.length > 0 ? mailboxes : [first];
  const mailbox = mailboxes.find((b) => b.id === currentId) ?? first;
  const t = useTranslations("cv.mail");
  const tc = useTranslations("cv");
  const tCommon = useTranslations("common");
  const whyNot = useWhyNot();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  const [q, setQ] = useState("");
  const search = useDebounced(q.trim());
  const [chosen, setChosen] = useState<MailPick[]>(picks);
  const [preview, setPreview] = useState<{ pick: MailFilePick; kind: PreviewKind; from: string } | null>(null);
  // For the picks of every mailbox together.
  const total = room;

  const mails = useInfiniteQuery({
    queryKey: [...mailboxesKey, mailbox.id, "mails", search],
    queryFn: ({ pageParam }) => listMailCvs(mailbox.id, { q: search || undefined, page: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: open,
    retry: (n, err) => (err as { statusCode?: number }).statusCode !== 409 && n < 1,
    staleTime: 60_000,
  });
  const expired = (mails.error as { statusCode?: number } | null)?.statusCode === 409;
  // A refresh reads the mailbox again (new mails come in at the top); « Charger plus » has its own spinner.
  const refreshing = mails.isRefetching && !mails.isFetchingNextPage;
  const list = mails.data?.pages.flatMap((p) => p.mails) ?? [];
  const picked = new Set(chosen.map(pickKey));
  const added = chosen.filter((p) => !picks.some((o) => pickKey(o) === pickKey(p))).length;


  return (
    <SheetPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50" />
        <SheetPrimitive.Content
          aria-describedby={undefined}
          className="data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-card shadow-soft outline-none data-[state=closed]:duration-300 data-[state=open]:duration-500 sm:w-[min(40rem,92vw)]"
        >
          <header className="flex items-center gap-3 px-5 pt-5 pb-4 sm:px-6">
            <ProviderTile service={mailboxService(mailbox)} className="size-11 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <SheetPrimitive.Title className="font-semibold text-lg leading-tight">{t("title", { count: Math.max(mailboxes.length, 1) })}</SheetPrimitive.Title>
              {/* Several: the tabs below say which one is open. */}
              {!tabs && (
                <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-sm">
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-whatsapp-dark" />
                  <span className="truncate">{mailbox.email}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={t("refreshLabel")}
              title={whyNot([refreshing, "wait"], [mails.isLoading, "loading"], [expired, { say: t("expired") }]) ?? t("refresh")}
              disabled={refreshing || mails.isLoading || expired}
              onClick={() => void mails.refetch()}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              <IconRefresh className={cn("size-4", refreshing && "animate-spin")} />
            </button>
            <SheetPrimitive.Close aria-label={tCommon("close")} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page hover:bg-page/70">
              <IconX className="size-4" />
            </SheetPrimitive.Close>
          </header>

          {tabs && (
            <div className="flex gap-2 overflow-x-auto px-5 pb-3 sm:px-6">
              <div role="tablist" aria-label={t("mailboxes")} className="flex min-w-0 gap-2">
                {tabList.map((b) => {
                  const on = b.id === mailbox.id;
                  const count = chosen.filter((p) => fromMailbox(p, b.id)).length;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setCurrentId(b.id)}
                      className={cn(
                        "inline-flex h-9 min-w-0 max-w-[16rem] shrink-0 items-center gap-2 rounded-full px-3 font-medium text-sm transition-colors",
                        on ? "bg-foreground text-background" : "bg-page text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <ProviderTile service={mailboxService(b)} className="size-5 rounded-md [&>svg]:size-3" />
                      <span className="truncate">{b.email}</span>
                      {count > 0 && (
                        <span className="shrink-0 rounded-full bg-whatsapp-dark px-1.5 text-[11px] text-white tabular-nums">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {canAdd && (
                <button
                  type="button"
                  aria-label={t("addMailbox")}
                  title={t("addMailbox")}
                  onClick={() => addMailbox()}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page text-muted-foreground hover:text-foreground"
                >
                  <IconPlus className="size-4" />
                </button>
              )}
            </div>
          )}

          <div className="space-y-3 px-5 pb-3 sm:px-6">
            <div className="relative">
              <IconSearch className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-4 size-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(ev) => setQ(ev.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchLabel")}
                className="h-11 rounded-full border-0 bg-page pr-4 pl-11 shadow-none"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 pb-4 sm:px-6">
            {expired ? (
              <div className="space-y-3 rounded-2xl bg-chip-amber p-4 text-chip-amber-foreground text-sm">
                {/* Only whoever connected it knows its password. */}
                {mailbox.mine ? (
                  <>
                    <p>{t("expired")}</p>
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 font-medium text-foreground hover:bg-card/70"
                    >
                      <ProviderTile service={mailboxService(mailbox)} className="size-6 rounded-md [&>svg]:size-3.5" />
                      {t("reconnect")}
                    </button>
                  </>
                ) : (
                  <p>{t("expiredShared", { name: mailbox.connectedBy ?? "" })}</p>
                )}
              </div>
            ) : mails.isLoading ? (
              Array.from({ length: 5 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-page" />)
            ) : mails.isError ? (
              <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive text-sm">
                {friendlyError(mails.error, t("readFailed"))}
              </p>
            ) : list.length === 0 && !mails.hasNextPage ? (
            // Empty only when nothing is left: a page with no CV but more after it shows « Charger plus ».
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-page px-6 py-10 text-center">
                <IconMail className="size-6 text-muted-foreground" />
                <p className="font-medium">{search ? t("noMatch") : t("empty")}</p>
                <p className="text-muted-foreground text-sm">{t("emptyText")}</p>
              </div>
            ) : (
              <>
                {list.map((mail) => (
                  <article key={mail.id} className="rounded-2xl bg-page p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card font-semibold text-muted-foreground text-xs"
                      >
                        {initials(mail.fromName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="min-w-0 truncate font-medium text-sm">{mail.fromName || t("unknownSender")}</p>
                          <time className="shrink-0 text-muted-foreground text-xs" dateTime={mail.date}>
                            {new Date(mail.date).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short" })}
                          </time>
                        </div>
                        {mail.subject && <p className="truncate text-muted-foreground text-xs">{mail.subject}</p>}
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {mail.attachments.map((a) => {
                        const pick = toPick(mailbox.id, mail, a);
                        const on = picked.has(pickKey(pick));
                        const full = !on && chosen.length >= total;
                        const kind = kindFromName(a.name);
                        const k = KIND_TILE[kind];
                        return (
                          <li key={a.id} className="flex min-w-0 items-center gap-1.5">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={on}
                              disabled={full}
                              title={whyNot([full, "max"])}
                              onClick={() => setChosen((c) => togglePick(c, pick, total))}
                              className={cn(
                                "flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors disabled:opacity-40",
                                on ? "bg-chip-green text-chip-green-foreground" : "bg-card hover:bg-card/70",
                              )}
                            >
                              <span
                                aria-hidden
                                className={cn(
                                  "flex size-5 shrink-0 items-center justify-center rounded-md transition-colors",
                                  on ? "bg-whatsapp-dark text-white" : "bg-page",
                                )}
                              >
                                {on && <IconCheck className="size-3.5" strokeWidth={3} />}
                              </span>
                              <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 font-semibold text-[10px]", k.tile)}>{t(`kind.${k.label}`)}</span>
                              <span className="min-w-0 flex-1 truncate font-medium text-sm" title={a.name}>
                                {a.name}
                              </span>
                              {looksLikeCv(a.name, mail.subject) && (
                                <span className="hidden shrink-0 rounded-full bg-page px-2 py-0.5 font-medium text-[11px] text-whatsapp-dark sm:inline">
                                  {t("likelyCv")}
                                </span>
                              )}
                              <span className={cn("shrink-0 text-xs tabular-nums", on ? "opacity-70" : "text-muted-foreground")}>{fileSize(a.size, tc, locale)}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreview({ pick, kind, from: mail.fromName })}
                              aria-label={t("previewOf", { name: a.name })}
                              title={t("preview")}
                              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                            >
                              <IconEye className="size-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                ))}
                {mails.hasNextPage && (
                  <button
                    type="button"
                    disabled={mails.isFetchingNextPage}
                    title={whyNot([mails.isFetchingNextPage, "wait"])}
                    onClick={() => void mails.fetchNextPage()}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-page font-medium text-sm hover:bg-page/70 disabled:opacity-60"
                  >
                    {mails.isFetchingNextPage && <Loader className="size-4 animate-spin" />}
                    {t("loadMore")}
                  </button>
                )}
              </>
            )}
          </div>

          <footer className="space-y-3 px-5 pt-3 pb-5 sm:px-6">
            <p className="flex items-start gap-2 text-muted-foreground text-xs">
              <IconShieldLock className="mt-px size-4 shrink-0" />
              {t("privacy")}
            </p>
            <div className="flex items-center gap-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm">
                  <span className="font-semibold tabular-nums">
                    {chosen.length} / {total}
                  </span>{" "}
                  <span className="text-muted-foreground">{t("chosen", { count: chosen.length })}</span>
                </p>
                {/* One segment per CV while it reads; a single bar for a large analysis. */}
                {total <= 10 ? (
                  <div className="flex gap-1" aria-hidden>
                    {Array.from({ length: total }, (_, i) => (
                      <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < chosen.length ? "bg-whatsapp-dark" : "bg-page")} />
                    ))}
                  </div>
                ) : (
                  <div className="h-1.5 overflow-hidden rounded-full bg-page" aria-hidden>
                    <div className="h-full rounded-full bg-whatsapp-dark transition-[width]" style={{ width: `${Math.min(100, (chosen.length / total) * 100)}%` }} />
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={action && (action.pending || chosen.length === 0)}
                title={whyNot([action?.pending, "wait"], [action && chosen.length === 0, "choose"])}
                onClick={() => onDone(chosen)}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90 disabled:opacity-40"
              >
                {action?.pending && <Loader className="size-4 animate-spin" />}
                {action ? action.label(chosen.length) : added > 0 ? t("add", { count: added }) : t("confirm")}
              </button>
            </div>
          </footer>
          <PreviewSheet
            open={preview !== null}
            onOpenChange={(next) => !next && setPreview(null)}
            title={preview?.pick.name ?? ""}
            subtitle={preview?.from || undefined}
            src={preview ? mailAttachmentUrl(preview.pick) : undefined}
            kind={preview?.kind ?? "pdf"}
            fileName={preview?.pick.name}
            unavailable={t("unavailable")}
          />
          {/* Inside the sheet's tree: Radix stacks it above, and a click in it does not close the sheet. */}
          {addDialog}
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
