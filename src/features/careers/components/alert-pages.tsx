"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMutation } from "@tanstack/react-query";
import { IconCheck } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { BusinessLockup } from "#/components/business-lockup";
import { confirmAlert, stopAlert } from "#/lib/api/careers-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

/**
 * The two pages a job alert e-mail links to. Each acts on a button, not on
 * opening, so a mail scanner that follows links confirms or stops nothing.
 */

function Frame({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations("careers.shell");
  return (
    <main className="min-h-svh bg-page px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <BusinessLockup />
        </div>
        <section className="space-y-5 rounded-3xl bg-card p-6 sm:p-8">{children}</section>
        <p className="text-center text-muted-foreground text-xs">{t("poweredBy")}</p>
      </div>
    </main>
  );
}

function Done({ title, text, children }: Readonly<{ title: string; text: string; children?: ReactNode }>) {
  return (
    <>
      <div className="flex items-start gap-3 rounded-2xl bg-chip-green p-4 text-chip-green-foreground">
        <IconCheck className="mt-0.5 size-5 shrink-0" />
        <div className="space-y-0.5">
          <p className="font-semibold">{title}</p>
          <p className="text-sm">{text}</p>
        </div>
      </div>
      {children}
    </>
  );
}

function Ask({
  title,
  text,
  button,
  pending,
  error,
  onClick,
}: Readonly<{ title: string; text: string; button: string; pending: boolean; error: string | null; onClick: () => void }>) {
  const whyNot = useWhyNot();
  return (
    <>
      <div className="space-y-2">
        <h1 className="font-semibold text-xl">{title}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
      </div>
      <button
        type="button"
        disabled={pending}
        title={whyNot([pending, "wait"])}
        onClick={onClick}
        className="h-12 w-full rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
      >
        {button}
      </button>
      {error && <p className="text-destructive text-sm">{error}</p>}
    </>
  );
}

export function AlertConfirmPage({ token }: Readonly<{ token: string }>) {
  const t = useTranslations("careers.alertConfirm");
  const confirm = useMutation({ mutationFn: () => confirmAlert(token) });
  return (
    <Frame>
      {confirm.isSuccess ? (
        <Done title={t("doneTitle")} text={t("doneText", { company: confirm.data.businessName })}>
          {confirm.data.slug && (
            <Link
              href={`/carrieres/${encodeURIComponent(confirm.data.slug)}`}
              className="flex h-12 w-full items-center justify-center rounded-full bg-page font-medium hover:bg-page/70"
            >
              {t("seeOffers")}
            </Link>
          )}
        </Done>
      ) : (
        <Ask
          title={t("title")}
          text={t("text")}
          button={t("button")}
          pending={confirm.isPending}
          error={confirm.isError ? friendlyError(confirm.error, t("invalid")) : null}
          onClick={() => confirm.mutate()}
        />
      )}
    </Frame>
  );
}

export function AlertStopPage({ token }: Readonly<{ token: string }>) {
  const t = useTranslations("careers.alertStop");
  const stop = useMutation({ mutationFn: () => stopAlert(token) });
  return (
    <Frame>
      {stop.isSuccess ? (
        <Done
          title={t("doneTitle")}
          text={stop.data.businessName ? t("doneText", { company: stop.data.businessName }) : t("doneTextNoName")}
        />
      ) : (
        <Ask
          title={t("title")}
          text={t("text")}
          button={t("button")}
          pending={stop.isPending}
          error={stop.isError ? friendlyError(stop.error, t("invalid")) : null}
          onClick={() => stop.mutate()}
        />
      )}
    </Frame>
  );
}
