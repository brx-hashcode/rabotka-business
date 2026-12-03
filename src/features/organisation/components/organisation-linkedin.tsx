"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LinkedInLogo } from "#/components/brand-logos";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { useLinkedinConnect } from "#/features/offers/components/linkedin-post-dialog";
import { disconnectLinkedin, getLinkedin, linkedinKey } from "#/lib/api/linkedin-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { getInitials } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";

/** LinkedIn's « in » on a white tile, like a mailbox's logo. */
function LinkedinTile() {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white">
      <LinkedInLogo className="size-5" />
    </span>
  );
}

/**
 * « LinkedIn »: the signed-in person's own account, the one « Publier sur
 * LinkedIn » posts an offer with — each team member connects theirs. The same
 * connection as in the offer's dialog, to see, connect or disconnect without
 * opening an offer. Hidden while Rabotka's LinkedIn app is not set up, or the
 * plan does not include it (unless an account is still connected).
 */
export function OrganisationLinkedin() {
  const t = useTranslations("organisation.linkedin");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const info = useQuery({ queryKey: linkedinKey, queryFn: getLinkedin });
  const { connect, connecting } = useLinkedinConnect();
  const [confirm, setConfirm] = useState(false);
  const disconnect = useMutation({
    mutationFn: disconnectLinkedin,
    onSuccess: () => {
      setConfirm(false);
      void queryClient.invalidateQueries({ queryKey: linkedinKey });
    },
    onError: (err) => toast.error(friendlyError(err, t("disconnectFailed"))),
  });

  const data = info.data;
  if (!data?.available) return null;
  const account = data.account;
  if (data.included === false && !account) return null;

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("text")}</p>
      </div>

      {account ? (
        <div className="flex items-center gap-3 rounded-2xl bg-page p-3">
          <Avatar className="size-10">
            {account.pictureUrl && <AvatarImage src={account.pictureUrl} alt="" />}
            <AvatarFallback className="bg-card text-xs">{getInitials(account.name)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-sm">{account.name}</span>
            <span className={account.expired ? "block text-chip-amber-foreground text-xs" : "block text-muted-foreground text-xs"}>
              {account.expired ? t("expired") : "LinkedIn"}
            </span>
          </span>
          {account.expired && (
            <button
              type="button"
              disabled={connecting}
              title={whyNot([connecting, "wait"])}
              onClick={() => void connect()}
              className="font-medium text-sm underline underline-offset-2 hover:no-underline disabled:opacity-50"
            >
              {t("reconnect")}
            </button>
          )}
          <button
            type="button"
            disabled={disconnect.isPending}
            title={whyNot([disconnect.isPending, "wait"])}
            onClick={() => setConfirm(true)}
            className="font-medium text-muted-foreground text-sm hover:text-foreground disabled:opacity-50"
          >
            {t("disconnect")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={connecting}
          title={whyNot([connecting, "wait"])}
          onClick={() => void connect()}
          className="group flex w-full items-center gap-3 rounded-2xl bg-page p-3 text-left transition-colors hover:bg-page/70 disabled:opacity-50"
        >
          <LinkedinTile />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">LinkedIn</span>
            <span className="block text-muted-foreground text-xs">{t("connectAccount")}</span>
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground group-hover:text-foreground">
            {connecting ? <Loader className="size-4 animate-spin" /> : <IconPlus className="size-4" />}
          </span>
        </button>
      )}

      <Dialog open={confirm} onOpenChange={(open) => !open && !disconnect.isPending && setConfirm(false)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
          {account && (
            <div className="space-y-5 p-6">
              <div className="flex items-center gap-3">
                <LinkedinTile />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-sm">{account.name}</span>
                  <span className="block text-muted-foreground text-xs">LinkedIn</span>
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
                  onClick={() => setConfirm(false)}
                  className="h-12 flex-1 rounded-full bg-page font-medium hover:bg-page/70 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  disabled={disconnect.isPending}
                  title={whyNot([disconnect.isPending, "wait"])}
                  onClick={() => disconnect.mutate()}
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
