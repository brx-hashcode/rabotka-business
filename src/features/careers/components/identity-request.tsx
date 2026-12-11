"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconBrandWhatsapp, IconCircleCheck, IconShieldCheck } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { appConfig } from "#/config";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { candidateStatusKey, sendIdentityRequest, type CandidateStatusView } from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

type Identity = NonNullable<CandidateStatusView["identity"]>;

/**
 * « Confirmez votre identité », asked by the business: the candidate gives
 * their WhatsApp number, Rabotka asks them there, they accept in the app.
 * The page never says whether the number has an account: the same words
 * whether a message went or not, with the way to get a verified account.
 */
export function IdentityRequest({ token, business, identity }: Readonly<{ token: string; business: string; identity: Identity }>) {
  const t = useTranslations("careers.status.identity");
  const locale = useLocale() as Locale;
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState(identity.phone ?? "");
  const send = useMutation({
    mutationFn: () => sendIdentityRequest(token, phone.trim()),
    // The card as it now stands (last sent, sends left): shown at once.
    onSuccess: (card) =>
      queryClient.setQueryData<CandidateStatusView>(candidateStatusKey(token), (page) => (page ? { ...page, identity: card } : page)),
    onError: () => void queryClient.invalidateQueries({ queryKey: candidateStatusKey(token) }),
  });

  if (identity.status === "ANSWERED") {
    return (
      <section className="flex items-start gap-3 rounded-3xl bg-card p-5 sm:p-7">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-chip-green text-chip-green-foreground">
          <IconCircleCheck className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">{t("answeredTitle")}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{t("answered", { business })}</p>
        </div>
      </section>
    );
  }

  const until = new Date(identity.expiresAt).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const sentAt = identity.lastSentAt ? new Date(identity.lastSentAt) : null;
  const noneLeft = identity.sendsLeftToday <= 0;
  return (
    <section className="space-y-4 rounded-3xl bg-card p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-chip-amber text-chip-amber-foreground">
          <IconShieldCheck className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-lg leading-tight">{t("title")}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">{t("body", { business, date: until })}</p>
        </div>
      </div>

      <ol className="space-y-2">
        {[t("step1"), t("step2"), t("step3")].map((text, i) => (
          <li key={text} className="flex items-start gap-3 text-sm leading-relaxed">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-lime font-semibold text-[#0f2414] text-xs tabular-nums">
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!send.isPending && !noneLeft && phone.trim()) send.mutate();
        }}
      >
        <label htmlFor="identity-phone" className="block font-medium text-sm">
          {t("phone")}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="identity-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+242 06 123 45 67"
            // Stacked on a phone: its full height (a flex-1 there collapsed it to
            // the text); beside the button from sm up, it takes the room left.
            className="h-12 w-full min-w-0 shrink-0 rounded-full bg-page px-5 text-base tabular-nums outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:w-auto sm:flex-1 sm:text-sm"
          />
          <button
            type="submit"
            disabled={send.isPending || noneLeft || !phone.trim()}
            title={whyNot([send.isPending, "wait"], [noneLeft, { say: t("noneLeft") }], [!phone.trim(), { say: t("phoneFirst") }])}
            className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#25d366] px-5 font-medium text-[#0b3d20] text-sm hover:bg-[#1ebe5b] disabled:opacity-50"
          >
            {send.isPending ? <Loader className="size-4 animate-spin" /> : <IconBrandWhatsapp className="size-5 shrink-0" />}
            {t("send")}
          </button>
        </div>
        {send.isError && <p className="text-destructive text-sm">{friendlyError(send.error, t("failed"))}</p>}
        {noneLeft && <p className="text-muted-foreground text-xs">{t("noneLeft")}</p>}
      </form>

      {sentAt && (
        <p className="rounded-2xl bg-page p-3.5 text-sm leading-relaxed">
          {t("sent", {
            date: sentAt.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" }),
            time: sentAt.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }),
          })}
        </p>
      )}

      <div className="space-y-2 rounded-2xl bg-page p-4">
        <p className="font-medium text-sm">{t("noAccountTitle")}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">{t("noAccount")}</p>
        <a
          href={appConfig.workerSignupUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-sm underline-offset-4 hover:underline"
        >
          <IconBrandWhatsapp className="size-4 shrink-0" />
          {t("signup")}
        </a>
      </div>
    </section>
  );
}
