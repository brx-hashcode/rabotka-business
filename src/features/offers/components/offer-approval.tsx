"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconArrowBackUp, IconCheck, IconHourglass, IconPencil, IconSend, IconUserStar } from "@tabler/icons-react";
import { toast } from "sonner";

import { ActionDialog } from "#/components/action-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { canHire, isAdmin } from "#/features/team/member-access";
import { useMember } from "#/features/team/use-member";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import {
  approveOffer,
  offerApprovalKey,
  refuseOffer,
  setOfferManager,
  submitOffer,
  type OfferApproval,
} from "#/lib/api/offer-approval-controller";
import { offersKey } from "#/lib/api/offer-controller";
import { getTeam, teamKey } from "#/lib/api/team-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";

/** The reason an Administrateur gives when sending an offer back (the server's bound). */
const REASON_MAX = 500;
/** « Aucun »: the Select needs a value of its own for it. */
const NONE = "none";

/** The view as it now is, and the offer around it: its status changed. */
function useApplyView(offerId: string) {
  const queryClient = useQueryClient();
  return (view: OfferApproval) => {
    queryClient.setQueryData(offerApprovalKey(offerId), view);
    void queryClient.invalidateQueries({ queryKey: [...offersKey, "list"] });
    void queryClient.invalidateQueries({ queryKey: [...offersKey, offerId], exact: true });
  };
}

/**
 * « En attente de validation »: an offer a Recruteur wrote, hidden from
 * candidates until an Administrateur approves it (« Valider l'offre ») or
 * sends it back with a reason (« Renvoyer au recruteur »). Sent back, it is
 * « À revoir »: edited, then « Renvoyer pour validation ».
 */
export function OfferApprovalBanner({ offerId, approval }: Readonly<{ offerId: string; approval: OfferApproval }>) {
  const t = useTranslations("offers.approval");
  const locale = useLocale() as Locale;
  const friendlyError = useFriendlyError();
  const whyNot = useWhyNot();
  const { role } = useMember();
  const admin = isAdmin(role);
  const hire = canHire(role);
  const apply = useApplyView(offerId);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");

  const approve = useMutation({
    mutationFn: () => approveOffer(offerId),
    onSuccess: (view) => {
      apply(view);
      toast.success(t("approved"));
    },
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });
  const refuse = useMutation({
    mutationFn: () => refuseOffer(offerId, reason.trim() || undefined),
    onSuccess: (view) => {
      apply(view);
      setRefusing(false);
      setReason("");
      toast.success(t("refused"));
    },
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });
  const submit = useMutation({
    mutationFn: () => submitOffer(offerId),
    onSuccess: (view) => {
      apply(view);
      toast.success(t("submitted"));
    },
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });

  if (!approval.pending) return null;
  const sentBack = !!approval.refusedAt;
  const busy = approve.isPending || refuse.isPending || submit.isPending;
  const author = approval.createdBy?.name;

  return (
    <section className="space-y-4 rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-chip-amber text-chip-amber-foreground">
          {sentBack ? <IconArrowBackUp className="size-5" /> : <IconHourglass className="size-5" />}
        </span>
        <div className="min-w-0 flex-1 space-y-1 pt-0.5">
          <h2 className="font-semibold">{sentBack ? t("sentBackTitle") : t("pendingTitle")}</h2>
          <p className="text-muted-foreground text-sm">
            {sentBack
              ? t("sentBackText", {
                  date: new Date(approval.refusedAt as string).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }),
                })
              : author
                ? t("pendingBy", { name: author })
                : t("pendingText")}
          </p>
          {!sentBack && !admin && <p className="text-muted-foreground text-sm">{t("adminsTold")}</p>}
        </div>
      </div>

      {sentBack && approval.refusalReason && (
        <blockquote className="whitespace-pre-line rounded-2xl bg-page p-4 text-sm">{approval.refusalReason}</blockquote>
      )}

      {(admin || (sentBack && hire)) && (
        <div className="flex flex-wrap gap-2">
          {admin && (
            <button
              type="button"
              disabled={busy}
              title={whyNot([busy, "wait"])}
              onClick={() => approve.mutate()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-medium text-sm text-white hover:bg-ink/90 disabled:opacity-50"
            >
              <IconCheck className="size-4" />
              {t("approve")}
            </button>
          )}
          {admin && !sentBack && (
            <button
              type="button"
              disabled={busy}
              title={whyNot([busy, "wait"])}
              onClick={() => setRefusing(true)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-4 font-medium text-sm hover:bg-page/70 disabled:opacity-50"
            >
              <IconArrowBackUp className="size-4" />
              {t("refuse")}
            </button>
          )}
          {sentBack && hire && (
            <>
              <Link
                href={`/espace/offres/${offerId}/modifier`}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-4 font-medium text-sm hover:bg-page/70"
              >
                <IconPencil className="size-4" />
                {t("edit")}
              </Link>
              <button
                type="button"
                disabled={busy}
                title={whyNot([busy, "wait"])}
                onClick={() => submit.mutate()}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full px-4 font-medium text-sm disabled:opacity-50",
                  admin ? "bg-page hover:bg-page/70" : "bg-ink text-white hover:bg-ink/90",
                )}
              >
                <IconSend className="size-4" />
                {t("submit")}
              </button>
            </>
          )}
        </div>
      )}

      <ActionDialog
        open={refusing}
        onOpenChange={setRefusing}
        icon={<IconArrowBackUp className="size-5" />}
        title={t("refuseTitle")}
        description={author ? t("refuseTextBy", { name: author }) : t("refuseText")}
        confirmLabel={t("refuse")}
        pending={refuse.isPending}
        onConfirm={() => refuse.mutate()}
      >
        <label className="block space-y-1.5">
          <span className="font-medium text-sm">{t("reason")}</span>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={REASON_MAX}
            rows={4}
            placeholder={t("reasonPlaceholder")}
            className="min-h-24 rounded-xl border-0 bg-page px-4 py-3 shadow-none"
          />
        </label>
      </ActionDialog>
    </section>
  );
}

/**
 * The « Responsable du recrutement » picker: an active member of the team,
 * or « Aucun » (the whole team gets the offer's e-mails).
 */
export function HiringManagerSelect({
  value,
  onChange,
  saving,
  className,
}: Readonly<{ value: string | null; onChange: (memberId: string | null) => void; saving?: boolean; className?: string }>) {
  const t = useTranslations("offers.manager");
  const whyNot = useWhyNot();
  const team = useQuery({ queryKey: teamKey, queryFn: getTeam });
  const active = (team.data?.members ?? []).filter((m) => m.status === "ACTIVE").sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : v)}>
      <SelectTrigger
        aria-label={t("title")}
        disabled={saving || !team.data}
        title={whyNot([saving || !team.data, "wait"])}
        className={cn("h-11 w-full rounded-xl border-0 bg-page px-4 shadow-none", className)}
      >
        <SelectValue placeholder={t("none")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{t("none")}</SelectItem>
        {active.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** « Responsable du recrutement » on the offer: who it is, and, for those who hire, a change. */
export function HiringManagerCard({ offerId, approval }: Readonly<{ offerId: string; approval: OfferApproval }>) {
  const t = useTranslations("offers.manager");
  const friendlyError = useFriendlyError();
  const hire = canHire(useMember().role);
  const apply = useApplyView(offerId);
  const save = useMutation({
    mutationFn: (memberId: string | null) => setOfferManager(offerId, memberId),
    onSuccess: (view) => {
      apply(view);
      toast.success(view.hiringManager ? t("saved", { name: view.hiringManager.name }) : t("cleared"));
    },
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });
  const current = save.isPending ? (save.variables ?? null) : (approval.hiringManager?.id ?? null);

  return (
    <section className="space-y-3 rounded-3xl bg-card p-6">
      <div className="flex items-center gap-2">
        <IconUserStar className="size-5 text-muted-foreground" />
        <h2 className="font-semibold text-lg">{t("title")}</h2>
      </div>
      {hire ? (
        <HiringManagerSelect value={current} onChange={(id) => save.mutate(id)} saving={save.isPending} />
      ) : (
        <p className="font-medium text-sm">{approval.hiringManager?.name ?? t("none")}</p>
      )}
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
    </section>
  );
}
