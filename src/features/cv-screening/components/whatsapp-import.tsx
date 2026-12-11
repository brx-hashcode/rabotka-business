"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog as SheetPrimitive } from "radix-ui";
import { IconBrandWhatsapp, IconCheck, IconChevronRight, IconEye, IconPlus, IconRefresh, IconShieldLock, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { ActionDialog } from "#/components/action-dialog";
import { PreviewSheet, previewKindOf, type PreviewKind } from "#/components/preview-sheet";
import { Switch } from "#/components/ui/switch";
import { INTL_LOCALE } from "#/i18n/config";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import {
  connectWhatsappNumber,
  listWhatsappFiles,
  listWhatsappNumbers,
  whatsappFileUrl,
  whatsappNumbersKey,
  type WhatsappNumber,
  type WhatsappNumbers,
} from "#/lib/api/whatsapp-numbers-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";
import { initials, isWhatsappPick, kindFromName, pickKey, togglePick, toWhatsappPick, type MailPick } from "../mail-picks";
import { runEmbeddedSignup } from "../whatsapp/embedded-signup";

const KIND_TILE = {
  pdf: { label: "pdf", tile: "bg-destructive/10 text-destructive" },
  docx: { label: "word", tile: "bg-chip-violet text-chip-violet-foreground" },
  image: { label: "photo", tile: "bg-chip-amber text-chip-amber-foreground" },
} as const;

/** Why a connection was refused, as the server names it (`code`). */
const CONNECT_ERROR_CODES = ["WHATSAPP_SIGNUP_FAILED", "WHATSAPP_NUMBER_MISMATCH", "WHATSAPP_LIMIT", "WHATSAPP_NOT_INCLUDED", "WHATSAPP_TAKEN"] as const;

function connectErrorCode(err: unknown): (typeof CONNECT_ERROR_CODES)[number] | null {
  const code = (err as { body?: { code?: unknown } } | null)?.body?.code;
  return typeof code === "string" && (CONNECT_ERROR_CODES as readonly string[]).includes(code) ? (code as (typeof CONNECT_ERROR_CODES)[number]) : null;
}

/** WhatsApp's mark on a white tile, the same in both themes. */
export function WhatsappTile({ className }: Readonly<{ className?: string }>) {
  return (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1ebe5b]", className)}>
      <IconBrandWhatsapp className="size-5" />
    </span>
  );
}

/** The numbers « Analyse de CV » opens: one's own, and those shared with the team. */
export function readableNumbers(data: WhatsappNumbers): WhatsappNumber[] {
  return data.numbers.filter((n) => n.canRead && (n.mine || !n.expired));
}

/** Whether the plan leaves room for another number (null: unlimited; 0: not in the plan). */
export function canAddNumber(data: WhatsappNumbers): boolean {
  if (data.limit === null) return true;
  return data.numbers.length < data.limit;
}

/** The connect dialog, opened with `connect`; `dialog` is rendered by the caller. */
export function useConnectWhatsapp(onConnected: (number: { id: string; displayPhone: string }) => void) {
  const [asked, setAsked] = useState<{ n: number; reconnect: boolean } | null>(null);
  return {
    connect: (reconnect = false) => setAsked((a) => ({ n: (a?.n ?? 0) + 1, reconnect })),
    dialog: (
      <ConnectWhatsappDialog
        key={asked?.n ?? 0}
        open={asked !== null}
        reconnect={asked?.reconnect ?? false}
        onOpenChange={(open) => !open && setAsked(null)}
        onConnected={onConnected}
      />
    ),
  };
}

/**
 * « Connecter WhatsApp Business »: what Rabotka will and will not do, then
 * Meta's popup, where the business picks its number. It keeps the app.
 */
function ConnectWhatsappDialog({
  open,
  reconnect,
  onOpenChange,
  onConnected,
}: Readonly<{
  open: boolean;
  /** Reconnecting one: its sharing stays as it was. */
  reconnect: boolean;
  onOpenChange: (open: boolean) => void;
  onConnected: (number: { id: string; displayPhone: string }) => void;
}>) {
  const t = useTranslations("cv.whatsapp.connect");
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const numbers = useQuery({ queryKey: whatsappNumbersKey, queryFn: listWhatsappNumbers, enabled: open });
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useMutation({
    mutationFn: async () => {
      const appId = numbers.data?.appId;
      const configId = numbers.data?.configId;
      if (!appId || !configId) throw new Error(t("failed"));
      const signup = await runEmbeddedSignup({ appId, configId });
      // Closed in Meta's window: nothing to say.
      if (!signup) return null;
      return connectWhatsappNumber({ ...signup, ...(reconnect ? {} : { shared }) });
    },
    onSuccess: async (number) => {
      if (!number) return;
      setError(null);
      await queryClient.invalidateQueries({ queryKey: whatsappNumbersKey });
      onOpenChange(false);
      onConnected(number);
    },
    onError: (err) => {
      const code = connectErrorCode(err);
      setError(code ? t(`errors.${code}`) : friendlyError(err, t("failed")));
    },
  });

  return (
    <ActionDialog
      open={open}
      onOpenChange={(next) => {
        if (connect.isPending) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
      wide
      icon={<IconBrandWhatsapp className="size-5" />}
      title={reconnect ? t("reconnectTitle") : t("title")}
      description={t("text")}
      confirmLabel={connect.isPending ? t("waiting") : t("confirm")}
      confirmDisabled={!numbers.data?.appId}
      pending={connect.isPending}
      onConfirm={() => !connect.isPending && connect.mutate()}
    >
      <div className="space-y-3">
        <ul className="space-y-2 rounded-2xl bg-page p-4 text-sm">
          {(["keep", "files", "never"] as const).map((k) => (
            <li key={k} className="flex gap-2.5">
              <IconCheck className="mt-0.5 size-4 shrink-0 text-whatsapp-dark" />
              <span>{t(`points.${k}`)}</span>
            </li>
          ))}
        </ul>
        {!reconnect && (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-page p-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-sm">{t("share")}</span>
              <span className="block text-muted-foreground text-xs">{t("shareHint")}</span>
            </span>
            <Switch checked={shared} onCheckedChange={setShared} />
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive text-sm">
            {error}
          </p>
        )}
        <div className="space-y-1.5 px-1 text-xs">
          <p className="text-muted-foreground">{t("requirements")}</p>
          <p>{t("switchHint")}</p>
        </div>
      </div>
    </ActionDialog>
  );
}

/**
 * « Ou depuis WhatsApp »: the connected numbers open the CVs they received;
 * without one, the connect dialog. Hidden while none can be connected.
 */
export function WhatsappImport({
  picks,
  room,
  disabled,
  onChange,
}: Readonly<{
  picks: MailPick[];
  /** CVs the picks may bring in all: the analysis's room, less the files added. */
  room: number;
  disabled: boolean;
  onChange: (picks: MailPick[]) => void;
}>) {
  const t = useTranslations("cv.whatsapp");
  const whyNot = useWhyNot();
  const query = useQuery({ queryKey: whatsappNumbersKey, queryFn: listWhatsappNumbers, staleTime: 60_000 });
  const [openId, setOpenId] = useState<string | null>(null);
  const { connect, dialog } = useConnectWhatsapp((n) => setOpenId(n.id));

  const data = query.data;
  if (!data?.available || data.limit === 0) return null;
  const mine = readableNumbers(data);
  const connected = mine.filter((n) => !n.expired);
  const open = mine.find((n) => n.id === openId);
  const canAdd = canAddNumber(data);
  if (mine.length === 0 && !canAdd) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-muted-foreground text-xs">
        <span aria-hidden className="h-px flex-1 bg-page" />
        {t("orFromWhatsapp")}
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
          <WhatsappTile />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">{t("connectNumber")}</span>
            <span className="block text-muted-foreground text-xs">{t("connectHint")}</span>
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
            <IconPlus className="size-4" />
          </span>
        </button>
      ) : (
        <div className="space-y-2">
          {mine.map((n) => {
            const count = picks.filter((p) => isWhatsappPick(p) && p.numberId === n.id).length;
            return (
              <button
                key={n.id}
                type="button"
                disabled={disabled}
                title={whyNot([disabled, "wait"])}
                onClick={() => (n.expired ? connect(true) : setOpenId(n.id))}
                className="group flex w-full min-w-0 items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70 disabled:opacity-50"
              >
                <WhatsappTile />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">{n.verifiedName ?? n.displayPhone}</span>
                  <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
                    {n.expired ? (
                      <span className="truncate text-chip-amber-foreground">{t("toReconnect")}</span>
                    ) : (
                      <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-whatsapp-dark" />
                        <span className="truncate">
                          {count > 0 ? t("picked", { count }) : n.connectedBy ? t("sharedBy", { name: n.connectedBy }) : n.displayPhone}
                        </span>
                      </>
                    )}
                  </span>
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
                  {n.expired ? <IconRefresh className="size-4" /> : <IconChevronRight className="size-4" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {dialog}
      {open && (
        <WhatsappCvSheet
          key={open.id}
          number={open}
          numbers={connected}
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
            connect(true);
          }}
        />
      )}
    </div>
  );
}

/**
 * The CVs a number received (30 days), to tick. Nothing is fetched from
 * WhatsApp until the analysis starts, or a preview is opened. With `action`,
 * its button starts that itself (an offer's « Importer depuis WhatsApp »).
 */
export function WhatsappCvSheet({
  number: first,
  numbers = [],
  open,
  onOpenChange,
  picks,
  room,
  onDone,
  onReconnect,
  action,
}: Readonly<{
  number: WhatsappNumber;
  /** The connected numbers: with several, tabs switch between them, the ticks kept. */
  numbers?: WhatsappNumber[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  picks: MailPick[];
  room: number;
  onDone: (picks: MailPick[]) => void;
  onReconnect: () => void;
  action?: { label: (count: number) => string; pending: boolean };
}>) {
  const t = useTranslations("cv.whatsapp");
  const tMail = useTranslations("cv.mail");
  const tCommon = useTranslations("common");
  const whyNot = useWhyNot();
  const locale = useLocale();
  const friendlyError = useFriendlyError();
  const [currentId, setCurrentId] = useState(first.id);
  const number = numbers.find((n) => n.id === currentId) ?? first;
  const tabs = numbers.length > 1;
  const [chosen, setChosen] = useState<MailPick[]>(picks);
  const [preview, setPreview] = useState<{ name: string; url: string; kind: PreviewKind; from: string } | null>(null);
  const total = room;

  const files = useInfiniteQuery({
    queryKey: [...whatsappNumbersKey, number.id, "files"],
    queryFn: ({ pageParam }) => listWhatsappFiles(number.id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: open,
    retry: (n, err) => (err as { statusCode?: number }).statusCode !== 409 && n < 1,
    staleTime: 30_000,
  });
  const expired = number.expired || (files.error as { statusCode?: number } | null)?.statusCode === 409;
  const refreshing = files.isRefetching && !files.isFetchingNextPage;
  const list = files.data?.pages.flatMap((p) => p.files) ?? [];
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
            <WhatsappTile className="size-11 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <SheetPrimitive.Title className="font-semibold text-lg leading-tight">{t("title")}</SheetPrimitive.Title>
              {!tabs && (
                <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-sm">
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-whatsapp-dark" />
                  <span className="truncate">{number.displayPhone}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={t("refreshLabel")}
              title={whyNot([refreshing, "wait"], [files.isLoading, "loading"]) ?? tMail("refresh")}
              disabled={refreshing || files.isLoading || expired}
              onClick={() => void files.refetch()}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              <IconRefresh className={cn("size-4", refreshing && "animate-spin")} />
            </button>
            <SheetPrimitive.Close aria-label={tCommon("close")} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page hover:bg-page/70">
              <IconX className="size-4" />
            </SheetPrimitive.Close>
          </header>

          {tabs && (
            <div role="tablist" aria-label={t("numbers")} className="flex gap-2 overflow-x-auto px-5 pb-3 sm:px-6">
              {numbers.map((n) => {
                const on = n.id === number.id;
                const count = chosen.filter((p) => isWhatsappPick(p) && p.numberId === n.id).length;
                return (
                  <button
                    key={n.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setCurrentId(n.id)}
                    className={cn(
                      "inline-flex h-9 min-w-0 max-w-[16rem] shrink-0 items-center gap-2 rounded-full px-3 font-medium text-sm transition-colors",
                      on ? "bg-foreground text-background" : "bg-page text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <IconBrandWhatsapp className="size-4 shrink-0 text-[#1ebe5b]" />
                    <span className="truncate">{n.displayPhone}</span>
                    {count > 0 && <span className="shrink-0 rounded-full bg-whatsapp-dark px-1.5 text-[11px] text-white tabular-nums">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 pb-4 sm:px-6">
            {expired ? (
              <div className="space-y-3 rounded-2xl bg-chip-amber p-4 text-chip-amber-foreground text-sm">
                {number.mine ? (
                  <>
                    <p>{t("expired")}</p>
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 font-medium text-foreground hover:bg-card/70"
                    >
                      <IconBrandWhatsapp className="size-4 text-[#1ebe5b]" />
                      {t("reconnect")}
                    </button>
                  </>
                ) : (
                  <p>{t("expiredShared", { name: number.connectedBy ?? "" })}</p>
                )}
              </div>
            ) : files.isLoading ? (
              Array.from({ length: 5 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-page" />)
            ) : files.isError ? (
              <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive text-sm">{friendlyError(files.error, t("readFailed"))}</p>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-page px-6 py-10 text-center">
                <IconBrandWhatsapp className="size-6 text-muted-foreground" />
                <p className="font-medium">{t("empty")}</p>
                <p className="text-muted-foreground text-sm">{t("emptyText")}</p>
              </div>
            ) : (
              <>
                {list.map((f) => {
                  const pick = toWhatsappPick(number.id, f);
                  const on = picked.has(pickKey(pick));
                  const full = !on && chosen.length >= total;
                  const kind = kindFromName(f.name);
                  const k = KIND_TILE[kind];
                  const from = f.fromName || t("unknownSender");
                  return (
                    <div key={f.id} className="flex min-w-0 items-center gap-1.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={full}
                        title={whyNot([full, "max"])}
                        onClick={() => setChosen((c) => togglePick(c, pick, total))}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left transition-colors disabled:opacity-40",
                          on ? "bg-chip-green text-chip-green-foreground" : "bg-page hover:bg-page/70",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn("flex size-5 shrink-0 items-center justify-center rounded-md transition-colors", on ? "bg-whatsapp-dark text-white" : "bg-card")}
                        >
                          {on && <IconCheck className="size-3.5" strokeWidth={3} />}
                        </span>
                        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card font-semibold text-muted-foreground text-xs">
                          {initials(from)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 truncate font-medium text-sm">{from}</span>
                            <time className={cn("shrink-0 text-xs", on ? "opacity-70" : "text-muted-foreground")} dateTime={f.receivedAt}>
                              {new Date(f.receivedAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short" })}
                            </time>
                          </span>
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 font-semibold text-[10px]", k.tile)}>{tMail(`kind.${k.label}`)}</span>
                            <span className={cn("min-w-0 truncate text-xs", on ? "opacity-80" : "text-muted-foreground")} title={f.name}>
                              {f.caption || f.name}
                            </span>
                            {f.imported && <span className="shrink-0 rounded-full bg-card px-2 py-0.5 font-medium text-[11px]">{t("imported")}</span>}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreview({ name: f.name, url: whatsappFileUrl(number.id, f.id), kind: previewKindOf(f.mime) ?? kind, from })
                        }
                        aria-label={tMail("previewOf", { name: f.name })}
                        title={tMail("preview")}
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-page text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <IconEye className="size-4" />
                      </button>
                    </div>
                  );
                })}
                {files.hasNextPage && (
                  <button
                    type="button"
                    disabled={files.isFetchingNextPage}
                    title={whyNot([files.isFetchingNextPage, "wait"])}
                    onClick={() => void files.fetchNextPage()}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-page font-medium text-sm hover:bg-page/70 disabled:opacity-60"
                  >
                    {files.isFetchingNextPage && <Loader className="size-4 animate-spin" />}
                    {tMail("loadMore")}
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
              <p className="min-w-0 flex-1 text-sm">
                <span className="font-semibold tabular-nums">
                  {chosen.length} / {total}
                </span>{" "}
                <span className="text-muted-foreground">{tMail("chosen", { count: chosen.length })}</span>
              </p>
              <button
                type="button"
                disabled={action && (action.pending || chosen.length === 0)}
                title={whyNot([action?.pending, "wait"], [action && chosen.length === 0, "choose"])}
                onClick={() => onDone(chosen)}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90 disabled:opacity-40"
              >
                {action?.pending && <Loader className="size-4 animate-spin" />}
                {action ? action.label(chosen.length) : added > 0 ? tMail("add", { count: added }) : tMail("confirm")}
              </button>
            </div>
          </footer>
          <PreviewSheet
            open={preview !== null}
            onOpenChange={(next) => !next && setPreview(null)}
            title={preview?.name ?? ""}
            subtitle={preview?.from || undefined}
            src={preview?.url}
            kind={preview?.kind ?? "pdf"}
            fileName={preview?.name}
            unavailable={t("unavailable")}
          />
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
