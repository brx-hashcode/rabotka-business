import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { Translator } from "#/i18n/translator";
import type { TimelineEvent } from "#/lib/api/candidate-notes-controller";

/** One line of a candidate's history, in the space's words. */
export function timelineLabel(e: TimelineEvent, t: Translator<"team.timeline">, locale: Locale): string {
  const who = e.member?.name;
  const day = (at: Date) => at.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  switch (e.kind) {
    case "APPLIED":
      return t("applied");
    case "IMPORTED":
      return t("imported");
    case "ANALYSED":
      return typeof e.score === "number" ? t("analysedScore", { score: e.score }) : t("analysed");
    case "VIEWED":
      return t("viewed");
    case "SHORTLISTED":
      return who ? t("shortlistedBy", { who }) : t("shortlisted");
    case "RETAINED":
      return who ? t("retainedBy", { who }) : t("retained");
    case "REFUSED":
      if (e.automatic) return t("refusedAuto");
      return who ? t("refusedBy", { who }) : t("refused");
    case "WITHDRAWN":
      // Only the candidate « retire » : the offer closing or a cancelled hire read otherwise.
      return e.cancelledBy === "EMPLOYER" ? t("hireCancelled") : e.cancelledBy === "SYSTEM" ? t("offerClosed") : t("withdrawn");
    case "INTERVIEW": {
      const at = e.interview ? new Date(e.interview.startsAt) : null;
      return at
        ? t("interviewAt", {
            date: day(at),
            time: at.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }),
          })
        : t("interview");
    }
    case "REPORT": {
      const at = e.interview ? new Date(e.interview.startsAt) : null;
      return at ? t("reportOf", { date: day(at) }) : t("report");
    }
    case "NOTE":
      return who ? t("noteBy", { who }) : t("noteFormer");
    case "OPINION": {
      const verdict = t(`verdict.${e.verdict ?? "none"}`);
      return who ? t("opinionBy", { who, verdict }) : t("opinionFormer", { verdict });
    }
  }
}

/** A day of the history: « Aujourd'hui », « Hier », or its date. */
export type TimelineDay = { key: string; label: string; today: boolean; events: TimelineEvent[] };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Groups the events (already in display order) by local day, keeping that
 * order. The year is written only when it isn't the current one.
 */
export function timelineDays(
  events: TimelineEvent[],
  t: Translator<"team.timeline">,
  locale: Locale,
  now = new Date(),
): TimelineDay[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const days: TimelineDay[] = [];
  for (const e of events) {
    const at = new Date(e.at);
    const key = dayKey(at);
    let day = days.at(-1);
    if (day?.key !== key) {
      const label =
        key === today
          ? t("today")
          : key === yesterday
            ? t("yesterday")
            : at.toLocaleDateString(INTL_LOCALE[locale], {
                weekday: "long",
                day: "numeric",
                month: "long",
                ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
              });
      day = { key, label, today: key === today, events: [] };
      days.push(day);
    }
    day.events.push(e);
  }
  return days;
}
