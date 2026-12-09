"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconClockHour4, IconDeviceMobile, IconLock, IconMicrophone, IconPlayerPlay } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import type { PracticeState } from "#/lib/api/interview-practice-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { whenParts } from "../when";
import { practiceAction } from "./practice-state";

/** The practice page of an invitation, or one of its sessions. */
export function practiceHref(token: string, session?: string) {
  return `/entretien/${encodeURIComponent(token)}/entrainement${session ? `?session=${encodeURIComponent(session)}` : ""}`;
}

/** The page where one more session is paid for. */
export function practicePayHref(token: string) {
  return `/entretien/${encodeURIComponent(token)}/entrainement/paiement`;
}

const BIG = "inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-base text-white transition-colors hover:bg-ink/90 disabled:opacity-60";

/**
 * What can be done now, by the practice state: start, resume, pay for one
 * more, or wait (and why). On the invitation the buttons lead to the
 * practice page; there (`onStart`) they start the session in place.
 */
export function PracticeActions({
  token,
  state,
  onStart,
  onResume,
  starting = false,
}: Readonly<{
  token: string;
  state: PracticeState;
  onStart?: () => void;
  onResume?: (sessionId: string) => void;
  starting?: boolean;
}>) {
  const t = useTranslations("interviewPractice.card");
  const locale = useLocale();
  const whyNot = useWhyNot();
  const action = practiceAction(state);

  return (
    <div className="space-y-3">
      {action.kind === "start" &&
        (onStart ? (
          <button type="button" onClick={onStart} disabled={starting} title={whyNot([starting, "wait"])} className={BIG}>
            {starting ? <Loader className="size-5 animate-spin" /> : <IconMicrophone className="size-5" />}
            {t("start")}
          </button>
        ) : (
          <Link href={practiceHref(token)} className={BIG}>
            <IconMicrophone className="size-5" />
            {t("start")}
          </Link>
        ))}

      {action.kind === "resume" &&
        (onResume ? (
          <button type="button" onClick={() => onResume(action.sessionId)} className={BIG}>
            <IconPlayerPlay className="size-5" />
            {t("resume")}
          </button>
        ) : (
          <Link href={practiceHref(token, action.sessionId)} className={BIG}>
            <IconPlayerPlay className="size-5" />
            {t("resume")}
          </Link>
        ))}

      {/* Paying is a page of its own, not a sheet over this one. */}
      {action.kind === "pay" && state.price && (
        <Link href={practicePayHref(token)} className={BIG}>
          <IconLock className="size-5" />
          {t("pay", { price: action.priceLabel })}
        </Link>
      )}

      <Hint state={state} action={action} locale={locale} />
    </div>
  );
}

function Hint({
  state,
  action,
  locale,
}: Readonly<{ state: PracticeState; action: ReturnType<typeof practiceAction>; locale: ReturnType<typeof useLocale> }>) {
  const t = useTranslations("interviewPractice.card");
  let text: string | null = null;
  let Icon = IconMicrophone;
  switch (action.kind) {
    case "start":
      if (state.left !== null && state.left > 0) text = state.used === 0 ? t("firstFree") : t("ready");
      break;
    case "resume":
      text = t("resumeHint");
      break;
    case "pay":
      text = t("payHint", { price: action.priceLabel });
      Icon = IconDeviceMobile;
      break;
    case "wait": {
      Icon = IconClockHour4;
      if (action.nextAt) {
        const when = whenParts(action.nextAt, locale, { year: false });
        text = t("wait", { date: when.dateInline, time: when.time });
      } else text = t("waitSoon");
      break;
    }
    case "closed":
      Icon = IconLock;
      text = state.sessions.length > 0 ? t("closed") : t("closedNone");
      break;
  }
  if (!text) return null;
  const boxed = action.kind === "wait" || action.kind === "closed";
  return (
    <p className={boxed ? "flex gap-3 rounded-2xl bg-page p-4 text-sm" : "text-center text-muted-foreground text-sm"}>
      {boxed && <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
      <span>{text}</span>
    </p>
  );
}
