"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  IconAlertTriangle,
  IconCalendarMonth,
  IconCalendarPlus,
  IconCheck,
  IconChevronRight,
  IconCircleCheckFilled,
  IconFileText,
  IconMicrophone,
  IconNotes,
  IconPlayerStopFilled,
  IconPlus,
  IconRefresh,
  IconUser,
} from "@tabler/icons-react";

import { Button } from "#/components/ui/button";
import { Textarea } from "#/components/ui/textarea";
import { useDictation } from "#/features/interviews/use-dictation";
import { useVideoPlan } from "#/features/interviews/use-video-plan";
import { VERDICTS } from "#/features/team/components/team-opinion";
import { canHire } from "#/features/team/member-access";
import { useMember } from "#/features/team/use-member";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { Translator } from "#/i18n/translator";
import {
  candidateKey,
  clearOpinion,
  getOpinions,
  setOpinion,
  type ApplicationKind,
  type Opinions,
  type Verdict,
} from "#/lib/api/candidate-notes-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import {
  getInterviewReport,
  interviewReportKey,
  interviewsKey,
  saveInterviewNotes,
  writeInterviewReport,
} from "#/lib/api/interview-controller";
import type { InterviewReport, VisioCandidate } from "#/lib/api/types";
import { cn } from "#/lib/utils";
import { LiveWaveform } from "#/components/live-waveform";
import { Elapsed, joinText } from "./interview-report-panel";
import { ScheduleInterviewDialog } from "./schedule-interview-dialog";

const MAX_NOTES = 8000;

/** Where the report stands, from the server's view of it. */
export type ReportStage = "locked" | "waiting" | "writing" | "ready" | "failed" | "none";

export function reportStage(r: InterviewReport | undefined, planAllowed: boolean): ReportStage {
  if (r?.report && !r.writing) return "ready";
  if (r?.scheduledFor) return "waiting";
  if (r?.writing) return "writing";
  if (!planAllowed) return "locked";
  if (r?.writingError) return "failed";
  return "none";
}

/** « dans 1 min 30 »: what is left before the report writes itself. */
export function untilText(at: string, now: number, t: Translator<"interviews.ended">): string {
  const s = Math.max(0, Math.round((new Date(at).getTime() - now) / 1000));
  if (s < 60) return t("inSeconds", { s });
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? t("inMinutesSeconds", { m, s: String(rest).padStart(2, "0") }) : t("inMinutes", { m });
}

/** The server's wait after the call, for the bar (AFTER_CALL_DELAY_MS there). */
const WAIT_MS = 2 * 60_000;

/** How far the wait is, 0 to 1. */
export function waitProgress(at: string, now: number): number {
  const left = new Date(at).getTime() - now;
  return Math.min(1, Math.max(0, 1 - left / WAIT_MS));
}

/** The headings the note can be laid out under, one click each. */
export const TOPICS = ["strengths", "watch", "availability", "salary", "next"] as const;

/**
 * The note with a heading added at its end (« Points forts : » on its own
 * line, a blank line before when the note has text), ready to type under.
 */
export function withTopic(notes: string, heading: string): string {
  const base = notes.replace(/\s+$/, "");
  return `${base ? `${base}\n\n` : ""}${heading}\n`;
}

/** Whether the note already has that heading on a line of its own. */
export function hasTopic(notes: string, heading: string): boolean {
  return notes.split("\n").some((l) => l.trim() === heading);
}

/** The candidate's application, as the team's « Avis » keys it. */
export function applicationOf(c: VisioCandidate | undefined): { kind: ApplicationKind; id: string } | null {
  if (c?.applicationId) return { kind: "rabotka", id: c.applicationId };
  if (c?.externalApplicationId) return { kind: "external", id: c.externalApplicationId };
  return null;
}

/** The offer's page, the candidate's card brought into view; null for a CV analysed against a job typed by hand. */
export function applicationHref(c: VisioCandidate | undefined): string | null {
  if (!c?.offerId) return null;
  const focus = c.applicationId ?? c.externalApplicationId;
  return `/espace/offres/${c.offerId}${focus ? `?candidature=${encodeURIComponent(focus)}` : ""}`;
}

/**
 * Where the call was, once « Terminer » ended it. The note takes the room:
 * written or spoken, laid out under headings, saved as it goes. Beside it,
 * the report on its way by itself, the team's « Avis », and what comes next.
 * Nothing to answer, nothing to lose by leaving.
 */
export function CallEnded({
  interviewId,
  candidateName,
  jobTitle,
  candidate,
  endedAt,
  onOpenReport,
}: Readonly<{
  interviewId: string;
  candidateName: string;
  jobTitle: string;
  candidate?: VisioCandidate;
  endedAt?: string | null;
  onOpenReport: () => void;
}>) {
  const queryClient = useQueryClient();
  const tr = useTranslations("interviews.ended");
  const locale = useLocale() as Locale;
  const friendlyError = useFriendlyError();
  const whyNot = useWhyNot();
  const key = interviewReportKey(interviewId);
  const videoPlan = useVideoPlan();
  const hire = canHire(useMember().role);
  const query = useQuery({
    queryKey: key,
    queryFn: () => getInterviewReport(interviewId),
    // Waiting or being written: looked at again until it is there (the bell tells too).
    refetchInterval: (q) => (q.state.data?.writing ? 3000 : false),
  });
  const saved = query.data;
  const stage = reportStage(saved, videoPlan.allowed);

  // The notes, saved a second after the last keystroke or dictated phrase.
  const [draft, setDraft] = useState<string | null>(null);
  const notes = draft ?? saved?.notes ?? "";
  const field = useRef<HTMLTextAreaElement>(null);
  // A note added once the report was written: it can be written again with it.
  const [addedSinceReport, setAddedSinceReport] = useState(false);
  const save = useMutation({
    mutationFn: (text: string) => saveInterviewNotes(interviewId, text),
    onSuccess: (data) => {
      // Saved in the last minute of the wait: the server moved the writing back.
      queryClient.setQueryData(key, data);
      if (data.generatedAt) setAddedSinceReport(true);
    },
  });
  useEffect(() => {
    if (draft === null || draft === saved?.notes) return;
    const t = setTimeout(() => save.mutate(draft), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the text decides
  }, [draft]);
  const dictation = useDictation((text) => setDraft((d) => joinText(d ?? saved?.notes ?? "", text).slice(0, MAX_NOTES)));
  // Typed a second ago and not saved yet: saved on the way out.
  const flush = () => {
    if (draft !== null && draft !== saved?.notes) void saveInterviewNotes(interviewId, draft).catch(() => undefined);
  };

  const addTopic = (heading: string) => {
    const next = withTopic(notes, heading).slice(0, MAX_NOTES);
    setDraft(next);
    // Straight under the heading, ready to type.
    requestAnimationFrame(() => {
      const el = field.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
      el.scrollTop = el.scrollHeight;
    });
  };

  const write = useMutation({
    mutationFn: async () => {
      // Written from the notes on screen, even typed a second ago.
      if (draft !== null && draft !== saved?.notes) await saveInterviewNotes(interviewId, draft);
      return writeInterviewReport(interviewId);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      setAddedSinceReport(false);
      void queryClient.invalidateQueries({ queryKey: interviewsKey });
    },
    onError: (err) => toast.error(friendlyError(err, tr("startFailed"))),
  });

  // The countdown, while it waits.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (stage !== "waiting") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stage]);

  let noteState: "noteOptional" | "saving" | "changed" | "saved" = "noteOptional";
  if (save.isPending) noteState = "saving";
  else if (draft !== null && draft !== saved?.notes) noteState = "changed";
  else if (notes) noteState = "saved";
  const endedTime = endedAt ? new Date(endedAt).toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" }) : null;

  const application = applicationOf(candidate);
  const href = applicationHref(candidate);
  const canSchedule = hire && Boolean(candidate && (application || candidate.cvResumeId));
  const [scheduling, setScheduling] = useState(false);

  return (
    <div className="flex size-full flex-col overflow-y-auto px-4 py-5 sm:px-6 lg:overflow-hidden">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 lg:min-h-0 lg:flex-1">
        <header className="flex items-center gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-whatsapp/12 text-whatsapp">
            <IconCheck className="size-5" stroke={2.5} />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-lg tracking-tight">{tr("title")}</h2>
            <p className="truncate text-muted-foreground text-sm">
              {candidateName} · {jobTitle}
              {endedTime && ` · ${tr("endedAt", { time: endedTime })}`}
            </p>
          </div>
        </header>

        <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* The note takes the room: written or spoken, the microphone in it, as in a message. */}
          <section className="flex min-h-80 flex-col overflow-hidden rounded-2xl bg-page lg:min-h-0">
            <div className="flex items-center gap-2 px-5 pt-4">
              <IconNotes className="size-4 text-muted-foreground" />
              <h3 className="font-medium text-sm">{tr("note")}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5 px-5 pt-3">
              {TOPICS.map((k) => {
                const heading = tr("topicLine", { label: tr(`topics.${k}`) });
                const used = hasTopic(notes, heading);
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={used}
                    title={whyNot([used, { say: tr("topicUsed") }])}
                    onClick={() => addTopic(heading)}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-card px-2.5 text-muted-foreground text-xs transition-colors hover:text-foreground disabled:opacity-40"
                  >
                    {used ? <IconCheck className="size-3" /> : <IconPlus className="size-3 text-whatsapp" />}
                    {tr(`topics.${k}`)}
                  </button>
                );
              })}
            </div>
            <Textarea
              ref={field}
              value={notes}
              onChange={(e) => setDraft(e.target.value.slice(0, MAX_NOTES))}
              placeholder={tr("notePlaceholder")}
              aria-label={tr("note")}
              className="field-sizing-content min-h-48 flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent px-5 pt-3 text-[15px] leading-relaxed shadow-none focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
            />
            {dictation.listening ? (
              <div className="space-y-2 px-3 pb-3" role="status" aria-live="polite">
                <p className={cn("line-clamp-2 min-h-5 px-2 text-sm", dictation.interim ? "text-foreground/70" : "text-muted-foreground italic")}>
                  {dictation.interim || tr("listening")}
                </p>
                <div className="flex items-center gap-3 rounded-full bg-card py-1 pr-1 pl-3">
                  <span className="relative flex size-2.5 shrink-0">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive/60" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
                  </span>
                  <Elapsed since={dictation.startedAt} />
                  <LiveWaveform analyser={dictation.analyser} />
                  <button
                    type="button"
                    aria-label={tr("stopDictation")}
                    title={tr("stopDictation")}
                    onClick={dictation.stop}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive text-white transition-transform hover:scale-105"
                  >
                    <IconPlayerStopFilled className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 py-2.5 pr-2.5 pl-5">
                <span className="flex items-center gap-1 text-muted-foreground text-xs" aria-live="polite">
                  {noteState === "saved" && <IconCheck className="size-3.5" />}
                  {tr(noteState)}
                </span>
                {dictation.supported && (
                  <button
                    type="button"
                    onClick={() => void dictation.start()}
                    className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-card px-4 text-sm transition-colors hover:bg-card/70"
                  >
                    <IconMicrophone className="size-4" />
                    {tr("dictate")}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Beside it: the report on its way, the team's « Avis », what comes next. */}
          <aside className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
            <ReportCard
              stage={stage}
              report={saved}
              scheduledFor={saved?.scheduledFor ?? null}
              now={now}
              addedSinceReport={addedSinceReport}
              pending={write.isPending}
              onWrite={() => write.mutate()}
              onOpen={onOpenReport}
            />

            {application && <VerdictCard kind={application.kind} id={application.id} />}

            {(href || canSchedule) && (
              <section className="space-y-2 rounded-2xl bg-page p-4">
                <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">{tr("next")}</p>
                {href && (
                  <Link href={href} onClick={flush} className={NEXT}>
                    <IconUser className="size-4 text-muted-foreground" />
                    {tr("openApplication")}
                    <IconChevronRight className="ml-auto size-4 text-muted-foreground" />
                  </Link>
                )}
                {canSchedule && (
                  <button type="button" onClick={() => setScheduling(true)} className={NEXT}>
                    <IconCalendarPlus className="size-4 text-muted-foreground" />
                    {tr("scheduleAnother")}
                    <IconChevronRight className="ml-auto size-4 text-muted-foreground" />
                  </button>
                )}
              </section>
            )}

            {/* Done here: back to the calendar. The note is already saved, the report follows by e-mail. */}
            <Button
              variant="ghost"
              className="h-12 w-full rounded-full bg-cta text-cta-foreground text-sm hover:bg-cta/90 hover:text-cta-foreground sm:h-12 lg:mt-auto"
              render={<Link href="/espace/entretiens" />}
              onClick={flush}
            >
              <IconCalendarMonth className="size-4" />
              {tr("back")}
            </Button>
          </aside>
        </div>
      </div>

      {scheduling && candidate && (
        <ScheduleInterviewDialog
          open={scheduling}
          onOpenChange={setScheduling}
          candidate={{
            name: candidateName,
            cvResumeId: candidate.cvResumeId ?? undefined,
            applicationId: candidate.applicationId ?? undefined,
            externalApplicationId: candidate.externalApplicationId ?? undefined,
            email: candidate.email,
          }}
          jobTitle={jobTitle}
        />
      )}
    </div>
  );
}

const NEXT = "flex h-11 w-full items-center gap-2.5 rounded-xl bg-card px-3.5 text-left text-sm transition-colors hover:bg-card/70";

/** My Oui / Peut-être / Non on the candidate, while the interview is fresh: the same « Avis » the team sees on the offer. */
function VerdictCard({ kind, id }: Readonly<{ kind: ApplicationKind; id: string }>) {
  const tr = useTranslations("interviews.ended");
  const tTeam = useTranslations("team");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const key = [...candidateKey(kind, id), "opinions"];
  const opinions = useQuery({ queryKey: key, queryFn: () => getOpinions(kind, id) });
  const opinion = useMutation({
    mutationFn: (v: Verdict | null) => (v ? setOpinion(kind, id, v) : clearOpinion(kind, id)),
    onSuccess: (next: Opinions) => {
      queryClient.setQueryData(key, next);
      void queryClient.invalidateQueries({ queryKey: [...candidateKey(kind, id), "timeline"] });
      // The counts on the offer's cards.
      void queryClient.invalidateQueries({ queryKey: ["offer-opinions"] });
    },
    onError: (err) => toast.error(friendlyError(err, tr("verdictFailed"))),
  });
  const mine = opinions.data?.mine ?? null;

  return (
    <section className="rounded-2xl bg-page p-4">
      <p className="font-medium text-sm">{tr("verdict")}</p>
      <p className="text-muted-foreground text-xs leading-relaxed">{tr("verdictLine")}</p>
      <div role="group" aria-label={tr("verdict")} className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-card p-1">
        {VERDICTS.map(({ v, icon: Icon, on }) => (
          <button
            key={v}
            type="button"
            aria-pressed={mine === v}
            disabled={opinions.isLoading || opinion.isPending}
            title={whyNot([opinion.isPending, "wait"], [opinions.isLoading, "loading"])}
            onClick={() => opinion.mutate(mine === v ? null : v)}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium text-sm transition-colors disabled:opacity-60",
              mine === v ? on : "text-muted-foreground hover:bg-page hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {tTeam(`verdict.${v}`)}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The report's card: what it is, where it stands, how far along, and the one action that fits. */
function ReportCard({
  stage,
  report,
  scheduledFor,
  now,
  addedSinceReport,
  pending,
  onWrite,
  onOpen,
}: Readonly<{
  stage: ReportStage;
  report: InterviewReport | undefined;
  scheduledFor: string | null;
  now: number;
  addedSinceReport: boolean;
  pending: boolean;
  onWrite: () => void;
  onOpen: () => void;
}>) {
  const tr = useTranslations("interviews.ended");
  let title = tr("report");
  let line: string;
  let action: React.ReactNode = null;
  const ghost = "h-10 flex-1 rounded-full bg-card px-4 text-sm sm:h-10";
  const primary = "h-10 flex-1 rounded-full px-4 text-sm sm:h-10";
  switch (stage) {
    case "locked":
      line = tr("locked");
      break;
    case "waiting":
      line = tr("waiting", { when: scheduledFor ? untilText(scheduledFor, now, tr) : tr("shortly") });
      action = (
        <Button type="button" variant="ghost" className={ghost} loading={pending} onClick={onWrite}>
          {tr("writeNow")}
        </Button>
      );
      break;
    case "writing":
      line = tr("writing");
      break;
    case "ready":
      title = tr("ready");
      line = addedSinceReport ? tr("noteMissing") : tr("emailed");
      action = (
        <>
          {addedSinceReport && (
            <Button type="button" variant="ghost" className={ghost} loading={pending} onClick={onWrite}>
              <IconRefresh className="size-4" />
              {tr("update")}
            </Button>
          )}
          <Button type="button" className={primary} onClick={onOpen}>
            {tr("read")}
          </Button>
        </>
      );
      break;
    case "failed":
      title = tr("failed");
      line = report?.writingError ?? tr("failedLine");
      action = (
        <Button type="button" variant="ghost" className={ghost} loading={pending} onClick={onWrite}>
          {tr("retry")}
        </Button>
      );
      break;
    default:
      line = tr("notEnough");
      action = (
        <Button type="button" variant="ghost" className={ghost} loading={pending} onClick={onWrite}>
          {tr("write")}
        </Button>
      );
  }
  let icon = <IconFileText className="size-5 text-muted-foreground" />;
  if (stage === "ready") icon = <IconCircleCheckFilled className="size-5 text-whatsapp" />;
  if (stage === "failed") icon = <IconAlertTriangle className="size-5 text-destructive" />;

  return (
    <section className="rounded-2xl bg-page p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card">{icon}</span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-medium text-sm">{title}</p>
          <p className="text-muted-foreground text-xs leading-relaxed">{line}</p>
          {(stage === "waiting" || stage === "writing") && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-card" role="progressbar" aria-label={tr("progress")}>
              <div
                className={cn("h-full rounded-full bg-whatsapp transition-[width] duration-1000 ease-linear", stage === "writing" && "w-full animate-pulse")}
                style={stage === "waiting" && scheduledFor ? { width: `${Math.round(waitProgress(scheduledFor, now) * 100)}%` } : undefined}
              />
            </div>
          )}
        </div>
      </div>
      {action && <div className="mt-3.5 flex gap-2">{action}</div>}
    </section>
  );
}
