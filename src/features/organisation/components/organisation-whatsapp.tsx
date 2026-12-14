"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { Switch } from "#/components/ui/switch";
import { canAddNumber, useConnectWhatsapp, WhatsappTile } from "#/features/cv-screening/components/whatsapp-import";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import {
  disconnectWhatsappNumber,
  listWhatsappNumbers,
  shareWhatsappNumber,
  whatsappNumbersKey,
  type WhatsappNumber,
} from "#/lib/api/whatsapp-numbers-controller";
import { useWhyNot } from "#/lib/use-why-not";

/**
 * « Numéros WhatsApp connectés »: the WhatsApp Business numbers whose received
 * CVs « Analyse de CV » picks from, as many as the plan allows. Each is seen
 * by whoever connected it, and by the team (not the Évaluateurs) once shared;
 * the account holder and the Administrateurs may disconnect any. Hidden while
 * none can be connected.
 */
export function OrganisationWhatsapp() {
  const t = useTranslations("organisation.whatsapp");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: whatsappNumbersKey, queryFn: listWhatsappNumbers });
  const { connect, dialog } = useConnectWhatsapp((n) => toast.success(t("connected", { phone: n.displayPhone })));
  const [confirm, setConfirm] = useState<WhatsappNumber | null>(null);
  const disconnect = useMutation({
    mutationFn: disconnectWhatsappNumber,
    onSuccess: () => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: whatsappNumbersKey });
    },
    onError: (err) => toast.error(friendlyError(err, t("disconnectFailed"))),
  });
  const share = useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) => shareWhatsappNumber(id, shared),
    onSuccess: (r) => {
      toast.success(r.shared ? t("sharedOn") : t("sharedOff"));
      void queryClient.invalidateQueries({ queryKey: whatsappNumbersKey });
    },
    onError: (err) => toast.error(friendlyError(err, t("shareFailed"))),
  });

  const data = query.data;
  if (!data?.available || data.limit === 0) return null;
  const canAdd = canAddNumber(data);

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("text")}</p>
      </div>

      {data.numbers.length > 0 && (
        <ul className="space-y-2">
          {data.numbers.map((n) => (
            <li key={n.id} className="space-y-3 rounded-2xl bg-page p-3">
              <div className="flex items-center gap-3">
                <WhatsappTile />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">{n.verifiedName ?? n.displayPhone}</span>
                  <span className={n.expired ? "block truncate text-chip-amber-foreground text-xs" : "block truncate text-muted-foreground text-xs"}>
                    {n.connectedBy
                      ? t(n.shared ? "connectedByShared" : "connectedByPrivate", { name: n.connectedBy })
                      : n.expired
                        ? t("expired")
                        : n.displayPhone}
                  </span>
                </span>
                {n.expired && n.mine && (
                  <button type="button" onClick={() => connect(true)} className="font-medium text-sm underline underline-offset-2 hover:no-underline">
                    {t("reconnect")}
                  </button>
                )}
                {n.canDisconnect && (
                  <button
                    type="button"
                    disabled={disconnect.isPending}
                    title={whyNot([disconnect.isPending, "wait"])}
                    onClick={() => setConfirm(n)}
                    className="font-medium text-muted-foreground text-sm hover:text-foreground disabled:opacity-50"
                  >
                    {t("disconnect")}
                  </button>
                )}
              </div>
              {/* Its person alone opens it to the team: it is their WhatsApp. */}
              {n.mine && (
                <label className="flex cursor-pointer items-center gap-3 border-card border-t pt-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-sm">{t("share")}</span>
                    <span className="block text-muted-foreground text-xs">{t("shareHint")}</span>
                  </span>
                  <Switch
                    checked={n.shared}
                    disabled={share.isPending}
                    title={whyNot([share.isPending, "wait"])}
                    onCheckedChange={(v) => share.mutate({ id: n.id, shared: v })}
                  />
                </label>
              )}
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
        <button
          type="button"
          onClick={() => connect()}
          className="group flex w-full items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70"
        >
          <WhatsappTile />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">{t("connect")}</span>
            <span className="block text-muted-foreground text-xs">{t("connectHint")}</span>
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
                <WhatsappTile />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-sm">{confirm.verifiedName ?? confirm.displayPhone}</span>
                  <span className="block text-muted-foreground text-xs">{confirm.displayPhone}</span>
                </span>
              </div>
              <div className="space-y-1">
                <DialogTitle className="font-semibold text-xl">{t("confirmTitle")}</DialogTitle>
                <DialogDescription className="text-muted-foreground text-sm">{t("confirmText")}</DialogDescription>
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
