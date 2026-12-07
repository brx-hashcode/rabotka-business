"use client";

import { useTranslations } from "next-intl";
import { useWhyNot } from "#/lib/use-why-not";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ProviderTile } from "#/components/mail-provider-logos";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { canAddMailbox, useConnectMailbox } from "#/features/cv-screening/components/mail-import";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { mailboxService, serviceLabel } from "#/features/cv-screening/mail-services";
import { disconnectMailbox, listMailboxes, mailboxesKey, shareMailbox, type Mailbox } from "#/lib/api/mailbox-controller";
import { Switch } from "#/components/ui/switch";

/**
 * « Messageries connectées »: the team's mailboxes « Analyse de CV » picks
 * CVs from, as many as the plan allows. Each is read by whoever connected
 * it, and by the team (not the Évaluateurs) once that person shares it; the
 * account holder and the Administrateurs may disconnect any. Hidden while
 * none can be connected.
 */
export function OrganisationMailboxes() {
  const t = useTranslations("organisation.mailboxes");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const boxes = useQuery({ queryKey: mailboxesKey, queryFn: listMailboxes });
  const { connect, dialog } = useConnectMailbox((box) => toast.success(t("connected", { email: box.email })));
  const [confirm, setConfirm] = useState<Mailbox | null>(null);
  const disconnect = useMutation({
    mutationFn: disconnectMailbox,
    onSuccess: () => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: mailboxesKey });
    },
    onError: (err) => toast.error(friendlyError(err, t("disconnectFailed"))),
  });

  const share = useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) => shareMailbox(id, shared),
    onSuccess: (r) => {
      toast.success(r.shared ? t("sharedOn") : t("sharedOff"));
      void queryClient.invalidateQueries({ queryKey: mailboxesKey });
    },
    onError: (err) => toast.error(friendlyError(err, t("shareFailed"))),
  });

  const data = boxes.data;
  if (!data?.available) return null;
  // Up to the plan's limit, for the whole team.
  const canAdd = canAddMailbox(data);
  const first = !data.mailboxes.some((b) => b.mine);

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("text")}
        </p>
      </div>

      {data.mailboxes.length > 0 && (
        <ul className="space-y-2">
          {data.mailboxes.map((box) => {
            return (
              <li key={box.id} className="space-y-3 rounded-2xl bg-page p-3">
                <div className="flex items-center gap-3">
                <ProviderTile service={mailboxService(box)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">{box.email}</span>
                  <span className={box.expired ? "block truncate text-chip-amber-foreground text-xs" : "block truncate text-muted-foreground text-xs"}>
                    {box.connectedBy
                      ? t(box.shared ? "connectedByShared" : "connectedByPrivate", { name: box.connectedBy })
                      : box.expired
                        ? t("expired")
                        : (serviceLabel(box) ?? box.server)}
                  </span>
                </span>
                {box.expired && box.mine && (
                  <button
                    type="button"
                    onClick={() => connect(box.email)}
                    className="font-medium text-sm underline underline-offset-2 hover:no-underline disabled:opacity-50"
                  >
                    {t("reconnect")}
                  </button>
                )}
                {box.canDisconnect && (
                  <button
                    type="button"
                    disabled={disconnect.isPending}
                    title={whyNot([disconnect.isPending, "wait"])}
                    onClick={() => setConfirm(box)}
                    className="font-medium text-muted-foreground text-sm hover:text-foreground disabled:opacity-50"
                  >
                    {t("disconnect")}
                  </button>
                )}
                </div>
                {/* Its person alone opens it to the team: it is their mail. */}
                {box.mine && box.provider === "imap" && (
                  <label className="flex cursor-pointer items-center gap-3 border-card border-t pt-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-sm">{t("share")}</span>
                      <span className="block text-muted-foreground text-xs">{t("shareHint")}</span>
                    </span>
                    <Switch
                      checked={box.shared}
                      disabled={share.isPending}
                      title={whyNot([share.isPending, "wait"])}
                      onCheckedChange={(v) => share.mutate({ id: box.id, shared: v })}
                    />
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canAdd && (
        <button
          type="button"
          onClick={() => connect()}
          className="group flex w-full items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70"
        >
          <ProviderTile />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">{first ? t("connectMailbox") : t("addMailbox")}</span>
            <span className="block text-muted-foreground text-xs">{first ? t("connectHint") : data.limit === null ? t("addHintOpen") : t("addHint", { limit: data.limit })}</span>
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
            <IconPlus className="size-4" />
          </span>
        </button>
      )}
      {dialog}

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && !disconnect.isPending && setConfirm(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
          {confirm && (
            <div className="space-y-5 p-6">
              <div className="flex items-center gap-3">
                <ProviderTile service={mailboxService(confirm)} />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-sm">{confirm.email}</span>
                  <span className="block text-muted-foreground text-xs">{serviceLabel(confirm) ?? confirm.server}</span>
                </span>
              </div>
              <div className="space-y-1">
                <DialogTitle className="font-semibold text-xl">{t("confirmTitle")}</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm">
                  {t("confirmText")}
                </DialogDescription>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={disconnect.isPending}
                  title={whyNot([disconnect.isPending, "wait"])}
                  onClick={() => setConfirm(null)}
                  className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  disabled={disconnect.isPending}
                  title={whyNot([disconnect.isPending, "wait"])}
                  onClick={() => disconnect.mutate(confirm.id)}
                  className="inline-flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-destructive font-medium text-white hover:bg-destructive/90 disabled:opacity-60"
                >
                  {disconnect.isPending && <Loader className="size-4 animate-spin" />}
                  {t("disconnect")}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
