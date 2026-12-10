"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconBrandWhatsapp, IconCheck, IconLink, IconPencil, IconTrash, IconUsersGroup, IconX } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { copyText } from "#/lib/clipboard";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import {
  createReferrer,
  listReferrers,
  referrersKey,
  removeReferrer,
  renameReferrer,
  type Referrer,
} from "#/lib/api/referrers-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { offerShareUrl } from "../share-url";

const ICON_BUTTON =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground hover:text-foreground disabled:opacity-50";
const FIELD = "h-11 min-w-0 flex-1 rounded-full bg-page px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * « Liens de cooptation »: each colleague shares the offer with their own
 * link, and the candidates it brings say « Recommandé par … ». They need no
 * account; any bonus stays between the organisation and them.
 */
export function ReferralLinksDialog({
  open,
  onOpenChange,
  slug,
  offer,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void; slug: string; offer: { reference: string; title: string } }>) {
  const t = useTranslations("offers.referrals");
  const friendly = useFriendlyError();
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const referrers = useQuery({ queryKey: referrersKey, queryFn: listReferrers, enabled: open });
  const [name, setName] = useState("");
  // Each change returns the person as it now is: the list takes it at once.
  const apply = (changed: Referrer) =>
    queryClient.setQueryData<Referrer[]>(referrersKey, (list = []) =>
      changed.removedAt
        ? list.filter((r) => r.id !== changed.id)
        : list.some((r) => r.id === changed.id)
          ? list.map((r) => (r.id === changed.id ? changed : r))
          : [changed, ...list],
    );

  const add = useMutation({
    mutationFn: () => createReferrer(name.trim()),
    onSuccess: (created) => {
      setName("");
      apply(created);
    },
    onError: (err) => toast.error(friendly(err, t("addFailed"))),
  });

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const linkOf = (r: Referrer) => offerShareUrl(origin, slug, offer.reference, r.source);
  const tooShort = name.trim().length < 2;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90svh] w-[calc(100vw-2rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
        <div className="space-y-5 overflow-y-auto p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-[#0f2414]">
              <IconUsersGroup className="size-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <DialogTitle className="font-semibold text-xl">{t("title")}</DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm leading-relaxed">{t("text")}</DialogDescription>
            </div>
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!tooShort && !add.isPending) add.mutate();
            }}
          >
            <input
              aria-label={t("namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={t("namePlaceholder")}
              className={FIELD}
            />
            <button
              type="submit"
              disabled={tooShort || add.isPending}
              title={whyNot([add.isPending, "wait"], [tooShort, { say: t("nameFirst") }])}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 font-medium text-sm text-white disabled:opacity-50"
            >
              {add.isPending && <Loader className="size-4 animate-spin" />}
              {t("add")}
            </button>
          </form>

          {referrers.isLoading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-page" />
          ) : referrers.isError ? (
            <p className="rounded-2xl bg-page px-4 py-3 text-sm">{t("loadFailed")}</p>
          ) : (referrers.data ?? []).length === 0 ? (
            <p className="rounded-2xl bg-page px-4 py-3 text-muted-foreground text-sm leading-relaxed">{t("empty")}</p>
          ) : (
            <ul className="space-y-2">
              {(referrers.data ?? []).map((r) => (
                <ReferrerRow key={r.id} referrer={r} link={linkOf(r)} offerTitle={offer.title} onChanged={apply} />
              ))}
            </ul>
          )}

          <p className="text-muted-foreground text-xs leading-relaxed">{t("note")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReferrerRow({
  referrer: r,
  link,
  offerTitle,
  onChanged,
}: Readonly<{ referrer: Referrer; link: string; offerTitle: string; onChanged: (r: Referrer) => void }>) {
  const t = useTranslations("offers.referrals");
  const friendly = useFriendlyError();
  const whyNot = useWhyNot();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(r.name);
  const [confirming, setConfirming] = useState(false);

  const rename = useMutation({
    mutationFn: () => renameReferrer(r.id, draft.trim()),
    onSuccess: (renamed) => {
      setEditing(false);
      setDraft(renamed.name);
      onChanged(renamed);
    },
    onError: (err) => toast.error(friendly(err, t("renameFailed"))),
  });
  const remove = useMutation({
    mutationFn: () => removeReferrer(r.id),
    onSuccess: (removed) => {
      toast.success(t("removed", { name: removed.name }));
      onChanged(removed);
    },
    onError: (err) => toast.error(friendly(err, t("removeFailed"))),
  });

  const copy = async () => {
    const ok = await copyText(link);
    if (ok) toast.success(t("linkCopied", { name: r.name }));
    else toast.error(t("linkFailed"));
  };
  // To the colleague, who then shares it with whoever they like.
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(t("whatsappText", { name: r.name, title: offerTitle, url: link }))}`;

  if (confirming) {
    return (
      <li className="space-y-3 rounded-2xl bg-page p-4">
        <p className="text-sm leading-relaxed">{t("removeConfirm", { name: r.name })}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="inline-flex h-9 items-center rounded-full bg-card px-4 font-medium text-sm"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            title={whyNot([remove.isPending, "wait"])}
            onClick={() => remove.mutate()}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-destructive px-4 font-medium text-sm text-white disabled:opacity-50"
          >
            {remove.isPending && <Loader className="size-4 animate-spin" />}
            {t("remove")}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 rounded-2xl bg-page p-3 pl-4">
      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim().length >= 2 && !rename.isPending) rename.mutate();
          }}
        >
          <input
            aria-label={t("rename")}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={80}
            autoFocus
            className="h-9 min-w-0 flex-1 rounded-full bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button type="submit" title={t("save")} disabled={draft.trim().length < 2 || rename.isPending} className={ICON_BUTTON}>
            {rename.isPending ? <Loader className="size-4 animate-spin" /> : <IconCheck className="size-4" />}
          </button>
          <button
            type="button"
            title={t("cancel")}
            onClick={() => {
              setDraft(r.name);
              setEditing(false);
            }}
            className={ICON_BUTTON}
          >
            <IconX className="size-4" />
          </button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-sm">{r.name}</p>
            <p className="text-muted-foreground text-xs tabular-nums">
              {t("brought", { count: r.candidates })}
              {r.hired > 0 && ` · ${t("hired", { count: r.hired })}`}
            </p>
          </div>
          <button type="button" title={t("copyLink")} onClick={() => void copy()} className={ICON_BUTTON}>
            <IconLink className="size-4" />
          </button>
          <a href={whatsapp} target="_blank" rel="noreferrer" title={t("sendWhatsapp", { name: r.name })} className={ICON_BUTTON}>
            <IconBrandWhatsapp className="size-4" />
          </a>
          <button type="button" title={t("rename")} onClick={() => setEditing(true)} className={ICON_BUTTON}>
            <IconPencil className="size-4" />
          </button>
          <button type="button" title={t("remove")} onClick={() => setConfirming(true)} className={ICON_BUTTON}>
            <IconTrash className="size-4" />
          </button>
        </>
      )}
    </li>
  );
}
