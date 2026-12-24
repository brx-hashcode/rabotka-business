"use client";

import { useLocale, useTranslations } from "next-intl";
import { Fragment, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconAlertTriangle, IconArrowBackUp, IconCalendarPlus, IconChevronDown, IconDownload, IconFileCertificate, IconFileOff, IconFileText, IconFileUpload, IconHistory, IconMail, IconPhone, IconRefresh, IconShieldCheck, IconStar, IconStarOff, IconTrash, IconClipboardCheck, IconUsers, IconUsersGroup } from "@tabler/icons-react";
import { UserRoundCheck, UserRoundX } from "lucide-react";
import { toast } from "sonner";

import { ActionDialog } from "#/components/action-dialog";
import { ScheduleInterviewDialog } from "#/features/interviews/components/schedule-interview-dialog";
import { PreviewSheet, previewKindOf } from "#/components/preview-sheet";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { Checkbox } from "#/components/ui/checkbox";
import { Textarea } from "#/components/ui/textarea";
import { AnalysingChip, CRITERIA, CvBlockedNote, ScoreRing, VerdictChip } from "#/features/cv-screening/components/cv-bits";
import { isAnalysing } from "#/features/applications/analysing";
import { BasicCvInsight } from "#/features/applications/components/basic-cv-insight";
import { CandidateInsight, detailsLabel } from "#/features/offers/components/candidate-insight";
import { MoreActionsMenu, opinionLabel, type MoreAction } from "#/features/offers/components/more-actions-menu";
import { DeleteImportedDialog, useCvBlock } from "#/features/offers/components/import-cvs";
import { AnswerFileLink } from "#/features/offers/components/answer-file-link";
import { AudioAnswer } from "#/features/offers/components/audio-answer";
import type { CvAnalysis } from "#/lib/api/offer-controller";
import { CvChatSheet } from "#/features/cv-screening/components/cv-chat-sheet";
import { INTL_LOCALE } from "#/i18n/config";
import { scoringBars } from "#/features/cv-screening/components/score-details";
import { PointsChip } from "#/features/offers/components/points-chip";
import { DeleteCvDialog } from "#/features/cv-screening/components/delete-cv-dialog";
import {
  analyseExternalApplications,
  externalApplicationsKey,
  refuseExternalApplication,
  requestCandidateIdentity,
  retainExternalApplication,
  unretainExternalApplication,
  type ExternalApplication,
} from "#/lib/api/careers-controller";
import { getMySubscription, mySubscriptionKey } from "#/lib/api/business-controller";
import { IdentityChip, identityOpen } from "#/features/applications/components/identity-chip";
import { OfferLetterChip, OfferLetterDialog } from "#/features/applications/components/offer-letter-dialog";
import { ReferencesChip, ReferencesDialog } from "#/features/applications/components/references-dialog";
import { TestChip, TestDialog } from "#/features/applications/components/test-dialog";
import { WritingSignals, WritingSignalsChip } from "#/features/applications/components/writing-signals";
import { sourceLabel } from "#/features/careers/candidate-source";
import { showExternalChange, showExternalStatus } from "#/features/offers/application-cache";
import { attachExternalCv } from "#/lib/api/imports-controller";
import { CV_ACCEPT } from "#/lib/api/cv-screening-controller";
import { useConfirmedShortlist } from "#/features/offers/use-shortlist";
import { applicationStatusLabel, statusClass, type ApplicationStage } from "#/features/offers/offer-labels";
import { DescriptionText } from "#/features/careers/components/description-text";
import { canSchedule } from "#/features/applications/can-schedule";
import { downloadFile } from "#/lib/api/download";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { cn, getInitials } from "#/lib/utils";
import { canHire } from "#/features/team/member-access";
import { useMember } from "#/features/team/use-member";
import { TeamOpinionButton } from "#/features/team/components/team-opinion";
import type { Verdict } from "#/lib/api/candidate-notes-controller";
import { useWhyNot } from "#/lib/use-why-not";

/** The analysis has more to show than its score and summary. */
export function hasInsight(a: CvAnalysis) {
  return (a.strengths?.length ?? 0) + (a.gaps?.length ?? 0) > 0 || Object.keys(a.criteria ?? {}).length > 0 || !!a.scoring;
}

/** The offer still takes decisions; once it ended, only reading is left. */
export function recruiting(a: Pick<ExternalApplication, "offer">) {
  return a.offer.status === "ACTIVE" || a.offer.status === "PARTIALLY_FILLED";
}

/** A careers-page stage, as the Rabotka status that reads the same. */
const STAGE_STATUS = { new: "PENDING", viewed: "VIEWED", shortlisted: "SHORTLISTED", hired: "ACCEPTED", closed: "REJECTED" } as const;

/** Where an application from the public careers page sits among the tabs. */
export function externalStage(a: Pick<ExternalApplication, "status" | "viewedAt" | "shortlistedAt">): ApplicationStage {
  if (a.status === "REFUSED" || a.status === "WITHDRAWN") return "closed";
  if (a.status === "RETAINED") return "hired";
  if (a.shortlistedAt) return "shortlisted";
  return a.viewedAt ? "viewed" : "new";
}

/** The pill's status: « Retirée » apart from a refusal, though both are closed. */
function externalPill(a: Pick<ExternalApplication, "status" | "viewedAt" | "shortlistedAt">) {
  return a.status === "WITHDRAWN" ? "WITHDRAWN" : STAGE_STATUS[externalStage(a)];
}

/** Someone who applied from the public page: their contact comes with it. */
export function ExternalApplicationCard({
  application: a,
  compare,
  opinions,
  focused,
  onOfferPage = false,
  detailsOpen = false,
}: Readonly<{
  application: ExternalApplication;
  /** On an offer's page: its box in the page's one selection (compare, refuse). */
  compare?: { selected: boolean; disabled: boolean; onToggle: () => void };
  /** On an offer's page: the team's opinions, counted. */
  opinions?: Record<Verdict, number>;
  /** Opened from a notification about it. */
  focused?: boolean;
  /** On the offer's own page: « Pour l'offre » would only repeat it. */
  onOfferPage?: boolean;
  /** The analysis and answers shown from the start (the board's window). */
  detailsOpen?: boolean;
}>) {
  const tLabels = useTranslations("labels");
  const t = useTranslations("offers.candidate");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const name = `${a.firstName} ${a.lastName}`.trim();
  // A CV the business imported: no one applied, so it says so rather than « Page carrières ».
  const imported = a.origin === "IMPORT";
  // From a spreadsheet, without a CV yet: « Ajouter un CV ».
  const noCvYet = imported && a.cvFileName === null;
  // Told of a decision only with an address: an imported CV may have none.
  const told = (key: "notified" | "unretained") => (a.email ? t(key, { name }) : t("decided"));
  // Deciding is for those who hire; an Évaluateur reads and gives its opinion.
  const hire = canHire(useMember().role);
  const shortlist = useConfirmedShortlist(a.offer.id);
  const [refusing, setRefusing] = useState(false);
  const [retaining, setRetaining] = useState(false);
  const [unretaining, setUnretaining] = useState(false);
  // One toggle for its analysis and its answers, as on a Rabotka applicant's card.
  const [showDetails, setShowDetails] = useState(detailsOpen);
  const [opinionOpen, setOpinionOpen] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [chatting, setChatting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletingCv, setDeletingCv] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [referencing, setReferencing] = useState(false);
  const [testing, setTesting] = useState(false);
  // « Proposition d'emploi »: someone who applied and is still in the running,
  // or one sent before (to read the answer).
  const letterShown = a.offerLetter === "SENT" || a.offerLetter === "ACCEPTED";
  const canPropose = hire && !imported && !!a.email && (a.status === "PENDING" || a.status === "RETAINED" || letterShown);
  // « Demander des références »: same people, or references asked before (to read them).
  const canReference = hire && !imported && !!a.email && (a.status === "PENDING" || a.status === "RETAINED" || !!a.references);
  // « Test pratique »: same people, or one sent before (to read the answers).
  const canTest = hire && !imported && !!a.email && (a.status === "PENDING" || a.status === "RETAINED" || (!!a.test && a.test.status !== "CANCELLED"));
  // « Vérifier l'identité »: someone who applied, still in the running, not verified yet.
  const canVerify =
    hire && !imported && !!a.email && (a.status === "PENDING" || a.status === "RETAINED") && a.identity?.status !== "VERIFIED";
  const { data: subscription } = useQuery({ queryKey: mySubscriptionKey, queryFn: getMySubscription, enabled: canVerify });
  const checksLeft = subscription?.entitlements.identityChecksRemaining;
  const verifyBlocked = identityOpen(a.identity)
    ? t("identity.pending")
    : subscription?.entitlements.identityChecksQuota === 0
      ? t("identity.notIncluded")
      : checksLeft === 0
        ? t("identity.usedUp")
        : null;
  const score = a.analysis?.status === "SCORED" ? a.analysis.score : null;
  // The backend's one score: the CV analysis (mixed with the test once
  // graded), else the Score Rabotka.
  const shown = a.score !== undefined ? a.score : (score ?? a.rulesScore ?? a.answersScore ?? null);
  const shownKind = a.scoreKind ?? (score !== null ? "CV" : a.test?.score != null ? "RULES" : "ANSWERS");
  // The analysis broke (the model, a timeout), not the file: it can be tried again.
  const analysisFailed = a.analysis?.status === "FAILED";
  // Queued or being read: its score is on its way, nothing to press.
  const analysingNow = isAnalysing(a);
  // Not read, and the plan cannot read it now: said on the card, with the way out.
  const cvBlock = useCvBlock();
  const canAnalyse = (!a.analysis || analysisFailed) && !analysingNow && a.status === "PENDING" && recruiting(a) && a.hasCv;
  const blocked = canAnalyse && cvBlock !== null;
  const insight = score !== null && !!a.analysis && hasInsight(a.analysis);
  // Not read by the AI: its score, if any, comes from the words of the CV, the
  // answers and the test.
  const withoutAi = score === null && a.hasCv && !analysingNow;
  const basicCv = withoutAi && a.basicCv?.readable && a.basicCv.marks.length > 0 ? a.basicCv : null;
  const explained = insight || basicCv !== null;
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const cvUrl = `/api/v1/business/me/external-applications/${encodeURIComponent(a.id)}/cv`;
  // The sheet shows a PDF; a Word file can only be saved.
  // PDF, Word and photos open in the panel; anything else downloads.
  const previewKind = previewKindOf(a.cvMimeType);
  const canShow = previewKind !== null;
  // What « ⋯ » offers, as on a Rabotka applicant's card.
  const more: MoreAction[] = [
    ...(a.hasCv
      ? [
          {
            key: "cv",
            label: canShow ? t("cv") : t("downloadCv"),
            icon: canShow ? IconFileText : IconDownload,
            onSelect: () => (canShow ? setReading(true) : void saveCv()),
          },
        ]
      : []),
    { key: "opinion", label: opinionLabel(opinions, t), icon: IconUsers, onSelect: () => setOpinionOpen(true) },
    // The business's own step before deciding; the candidate is not told.
    ...(hire && a.status === "PENDING" && recruiting(a)
      ? [
          {
            key: "shortlist",
            label: a.shortlistedAt ? t("unshortlist") : t("shortlist"),
            icon: a.shortlistedAt ? IconStarOff : IconStar,
            onSelect: () => shortlist.ask({ targets: { rabotka: [], external: [a.id] }, shortlisted: !a.shortlistedAt, who: name }),
            disabled: shortlist.isPending,
          },
        ]
      : []),
    ...(canVerify
      ? [
          {
            key: "identity",
            label: t("identity.action"),
            icon: IconShieldCheck,
            onSelect: () => setVerifying(true),
            ...(verifyBlocked ? { disabled: true, hint: verifyBlocked } : {}),
          },
        ]
      : []),
    ...(canPropose
      ? [
          {
            key: "offer-letter",
            label: letterShown ? t("offerLetter.view") : t("offerLetter.action"),
            icon: IconFileCertificate,
            onSelect: () => setProposing(true),
          },
        ]
      : []),
    ...(canTest
      ? [
          {
            key: "test",
            label: a.test && a.test.status !== "CANCELLED" ? t("test.view") : t("test.action"),
            icon: IconClipboardCheck,
            onSelect: () => setTesting(true),
          },
        ]
      : []),
    ...(canReference
      ? [
          {
            key: "references",
            label: a.references ? t("references.view") : t("references.action"),
            icon: IconUsersGroup,
            onSelect: () => setReferencing(true),
          },
        ]
      : []),
    // With or without a CV analysis: the address they applied with is enough.
    ...(hire && canSchedule(a)
      ? [{ key: "interview", label: t("schedule"), icon: IconCalendarPlus, onSelect: () => setScheduling(true) }]
      : []),
    // A mistaken « Retenir », or a candidate who fell through: the post is freed.
    ...(hire && a.status === "RETAINED"
      ? [{ key: "unretain", label: t("unretain"), icon: IconArrowBackUp, onSelect: () => setUnretaining(true) }]
      : []),
    // Kept until the business decides otherwise: its files and what quotes them.
    ...(hire && !a.cvRemoved && (a.hasCv || a.analysis)
      ? [
          {
            key: "delete-cv",
            label: t("deleteCv"),
            icon: IconFileOff,
            onSelect: () => setDeletingCv(true),
            tone: "danger" as const,
            // Being read: it would come back as the reading ends.
            ...(analysingNow ? { disabled: true, hint: t("deleteCvReading") } : {}),
          },
        ]
      : []),
    // A CV the business imported (a wrong file, a duplicate): taken off the offer.
    ...(hire && imported && a.status !== "RETAINED"
      ? [{ key: "delete", label: t("delete"), icon: IconTrash, onSelect: () => setDeleting(true), tone: "danger" as const }]
      : []),
  ];

  const refreshList = () => void queryClient.invalidateQueries({ queryKey: externalApplicationsKey });
  // The card shows the decision at once; an error puts it back (application-cache.ts).
  const decide = (status: ExternalApplication["status"], close: () => void) => () => {
    close();
    return { undo: showExternalStatus(queryClient, a.id, status) };
  };
  const failed = (message: string) => (err: unknown, _vars: unknown, ctx?: { undo: () => void }) => {
    ctx?.undo();
    refreshList();
    toast.error(friendlyError(err, message));
  };

  const refuse = useMutation({
    mutationFn: () => refuseExternalApplication(a.id, message.trim() || undefined),
    onMutate: decide("REFUSED", () => setRefusing(false)),
    onSuccess: () => {
      refreshList();
      toast.success(told("notified"));
    },
    onError: failed(t("refuseFailed")),
  });

  const analyse = useMutation({
    mutationFn: () => analyseExternalApplications(a.offer.id, a.id, analysisFailed),
    onSuccess: () => {
      refreshList();
      setAnalysing(false);
    },
    onError: (err) => {
      // The plan may have run out meanwhile: the card then says so.
      void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      // Already on its way (queued at import, or being read): said, and shown.
      if ((err as { statusCode?: number }).statusCode === 409) {
        toast.info(friendlyError(err, t("analyseFailed")));
        setAnalysing(false);
        refreshList();
        return;
      }
      toast.error(friendlyError(err, t("analyseFailed")));
    },
  });

  const retain = useMutation({
    mutationFn: () => retainExternalApplication(a.id),
    onMutate: decide("RETAINED", () => setRetaining(false)),
    onSuccess: () => {
      refreshList();
      toast.success(told("notified"));
    },
    onError: failed(t("retainFailed")),
  });

  const verify = useMutation({
    mutationFn: () => requestCandidateIdentity(a.id),
    onSuccess: () => {
      setVerifying(false);
      refreshList();
      void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      toast.success(t("identity.sent", { name }));
    },
    onError: (err) => {
      refreshList();
      void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      toast.error(friendlyError(err, t("identity.failed")));
    },
  });

  const unretain = useMutation({
    mutationFn: () => unretainExternalApplication(a.id),
    onMutate: decide("PENDING", () => setUnretaining(false)),
    onSuccess: () => {
      refreshList();
      toast.success(told("unretained"));
    },
    onError: failed(t("unretainFailed")),
  });

  const cvInput = useRef<HTMLInputElement>(null);
  const addCv = useMutation({
    mutationFn: (file: File) => attachExternalCv(a.id, file),
    onSuccess: (patch) => {
      // The card turns at once: its CV, then « Analyse du CV en cours… ».
      showExternalChange(queryClient, a.id, patch);
      refreshList();
      if (patch.analysisQueued) void queryClient.invalidateQueries({ queryKey: mySubscriptionKey });
      toast.success(patch.analysisQueued ? t("addCvRead") : t("addCvDone"));
    },
    onError: (err) => toast.error(friendlyError(err, t("addCvFailed"))),
  });

  async function saveCv() {
    try {
      await downloadFile(cvUrl, a.cvFileName ?? "cv");
      refreshList();
    } catch (err) {
      toast.error(friendlyError(err, t("openFailed")));
    }
  }

  return (
    <li
      id={`candidature-${a.id}`}
      className={cn("flex scroll-mt-24 flex-col gap-3 rounded-3xl bg-page p-5", focused && "ring-2 ring-whatsapp-dark")}
    >
      {shortlist.dialog}
      <div className="flex items-start gap-3.5">
        {compare && (
          <label className="flex w-6 shrink-0 cursor-pointer flex-col items-center pt-4">
            <Checkbox
              checked={compare.selected}
              disabled={compare.disabled}
              title={whyNot([compare.disabled, "max"])}
              onCheckedChange={compare.onToggle}
              aria-label={t("compareAria", { name })}
              className="size-5 rounded-md"
            />
          </label>
        )}
        {shown !== null ? (
          <ScoreRing score={shown} />
        ) : (
          <Avatar
            className={cn(
              "size-14 rounded-2xl",
              // Being read: a soft pulse around the initials.
              analysingNow && "ring-2 ring-brand-lime ring-offset-2 ring-offset-page motion-safe:animate-pulse",
            )}
          >
            <AvatarFallback className="rounded-2xl bg-brand-lime font-semibold text-[#0f2414]">{getInitials(name)}</AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="mt-1 flex flex-wrap gap-1.5">
            {shown !== null && <VerdictChip score={shown} />}
            {shown !== null && shownKind !== "CV" && (
              <span
                title={shownKind === "CV_TEST" && score !== null ? t("cvTestHint", { cv: score, test: a.test?.score ?? 0 }) : undefined}
                className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px] text-muted-foreground"
              >
                {shownKind === "CV_TEST" ? t("cvTestScore") : shownKind === "RULES" || shownKind === "BASIC" ? t("rulesScore") : t("answersScore")}
              </span>
            )}
            {withoutAi && (
              <span title={t("basicCv.note")} className="rounded-full bg-chip-amber px-2 py-0.5 font-medium text-[11px] text-chip-amber-foreground">
                {t("basicCv.tag")}
              </span>
            )}
            {a.identity && <IdentityChip identity={a.identity} />}
            {a.offerLetter && <OfferLetterChip status={a.offerLetter} />}
            {a.references && <ReferencesChip summary={a.references} />}
            {a.test && <TestChip badge={a.test} />}
            {a.signals && <WritingSignalsChip onOpen={() => setShowDetails(true)} />}
            {a.cvRemoved && <span className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px] text-muted-foreground">{t("cvRemoved")}</span>}
            <span className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px]">
              {a.source === "import-sheet" ? t("importedSheet") : imported ? t("imported") : t("careersPage")}
            </span>
            {noCvYet && <span className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px] text-muted-foreground">{t("noCv")}</span>}
            {a.referrer ? (
              <span className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px]">{t("referredBy", { name: a.referrer })}</span>
            ) : a.source && a.source !== "direct" && a.source !== "import-device" && a.source !== "import-sheet" && (
              <span className="rounded-full bg-card px-2 py-0.5 font-medium text-[11px] text-muted-foreground">{t("via", { source: sourceLabel(a.source, tLabels) })}</span>
            )}
          </p>
          {analysingNow && <AnalysingChip className="mt-1.5" />}
          {withoutAi && !a.analysis && a.basicCv?.readable === false && (
            <p className="mt-1 text-muted-foreground text-xs">{t("basicCv.unreadable")}</p>
          )}
          {a.analysis && a.analysis.status !== "QUEUED" && score === null && (
            <p className="mt-1 text-muted-foreground text-xs">{analysisFailed ? t("analysisFailed") : t("unreadable")}</p>
          )}
        </div>
        {/* Where it stands, in the words and colours of a Rabotka applicant's card. */}
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 font-medium text-xs", statusClass(externalPill(a)))}>
          {applicationStatusLabel(externalPill(a), tLabels)}
        </span>
      </div>

      {!onOfferPage && (
        <Link href={`/app/jobs/${a.offer.id}`} className="group space-y-0.5 rounded-2xl bg-card p-3">
          <span className="block text-muted-foreground text-[11px] uppercase tracking-wide">{t("forOffer")}</span>
          <span className="line-clamp-1 font-medium text-sm group-hover:underline">{a.offer.title}</span>
        </Link>
      )}

      {a.alsoApplied && a.alsoApplied.length > 0 && <AlsoApplied offers={a.alsoApplied} />}

      {(a.email || a.phone) && (
        <div className="flex flex-col items-start gap-1 text-sm">
          {a.email && (
            <a href={`mailto:${a.email}`} className="flex max-w-full items-center gap-2 hover:underline">
              <IconMail className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{a.email}</span>
            </a>
          )}
          {a.phone && (
            <a href={`tel:${a.phone}`} className="flex max-w-full items-center gap-2 hover:underline">
              <IconPhone className="size-4 shrink-0 text-muted-foreground" />
              {a.phone}
            </a>
          )}
        </div>
      )}
      {/* An imported CV read without an address: nobody can be told by e-mail. */}
      {imported && !a.email && a.analysis && !analysingNow && (
        <p className="text-muted-foreground text-xs">{t("noEmail")}</p>
      )}

      {a.analysis?.summary && <p className="line-clamp-3 text-sm leading-relaxed">{a.analysis.summary}</p>}

      {blocked && cvBlock && <CvBlockedNote block={cvBlock} compact className="rounded-2xl bg-card px-3.5 py-2.5" />}

      {a.knockedOut && (
        <p className="flex items-center gap-1.5 text-chip-amber-foreground text-xs">
          <IconAlertTriangle className="size-3.5 shrink-0" />
          {t("knockedOut")}
        </p>
      )}

      {/* The same row, in the same order, as a Rabotka applicant's: read, then decide. */}
      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
        {(explained || a.answers.length > 0 || a.signals) && (
          <button
            type="button"
            aria-expanded={showDetails}
            onClick={() => setShowDetails(!showDetails)}
            className="mr-auto inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70"
          >
            {basicCv ? t("basicCv.why") : explained || a.answers.length > 0 ? detailsLabel(insight, a.answers.length > 0, t) : t("signals.see")}
            <IconChevronDown className={cn("size-4 transition-transform", showDetails && "rotate-180")} />
          </button>
        )}
        {hire && noCvYet && (
          <>
            <button
              type="button"
              disabled={addCv.isPending}
              title={whyNot([addCv.isPending, "wait"])}
              onClick={() => cvInput.current?.click()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70 disabled:opacity-60"
            >
              <IconFileUpload className="size-4" />
              {addCv.isPending ? t("addCvSending") : t("addCv")}
            </button>
            <input
              ref={cvInput}
              type="file"
              accept={CV_ACCEPT}
              className="hidden"
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                if (file) addCv.mutate(file);
                ev.target.value = "";
              }}
            />
          </>
        )}
        {canAnalyse && !blocked && (
          <button
            type="button"
            onClick={() => setAnalysing(true)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70"
          >
            {analysisFailed && <IconRefresh className="size-4" />}
            {analysisFailed ? t("retryAnalysis") : t("analyse")}
          </button>
        )}
        {score !== null && (
          <button
            type="button"
            disabled={a.cvRemoved}
            title={a.cvRemoved ? t("cvRemovedByTeam") : undefined}
            onClick={() => setChatting(true)}
            className="inline-flex h-10 shrink-0 items-center rounded-full bg-brand-lime px-4 font-medium text-[#0f2414] text-sm disabled:opacity-60"
          >
            {t("ask")}
          </button>
        )}
        {hire && a.status === "PENDING" && (
          <>
            <button
              type="button"
              onClick={() => setRefusing(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70"
            >
              <UserRoundX className="size-4" />
              {t("refuse")}
            </button>
            {recruiting(a) && (
              <button
                type="button"
                onClick={() => setRetaining(true)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-sm text-white"
              >
                <UserRoundCheck className="size-4" />
                {t("retain")}
              </button>
            )}
          </>
        )}
        <MoreActionsMenu name={name} actions={more} />
      </div>

      <TeamOpinionButton
        kind="external"
        id={a.id}
        name={name}
        summary={opinions}
        open={opinionOpen}
        onOpenChange={setOpinionOpen}
      />

      {showDetails && a.answers.length > 0 && (
        <dl className="space-y-2 rounded-2xl bg-card p-4 text-sm">
          <p className="font-medium text-sm">{t("answers")}</p>
          {a.answers.map((answer) => (
            <div key={answer.label}>
              <dt className="flex items-start justify-between gap-2 text-muted-foreground">
                <span className="min-w-0">{answer.label}</span>
                <PointsChip points={answer.points} max={answer.maxPoints} />
              </dt>
              <dd className="font-medium">
                {answer.fileId && answer.kind === "VOICE" ? (
                  <AudioAnswer fileId={answer.fileId} />
                ) : answer.fileId ? (
                  <AnswerFileLink fileId={answer.fileId} name={answer.value} label={answer.label} />
                ) : (
                  <DescriptionText text={answer.value === "yes" ? t("yes") : answer.value === "no" ? t("no") : answer.value} />
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {showDetails && a.signals && <WritingSignals signals={a.signals} />}
      {showDetails && basicCv && <BasicCvInsight cv={basicCv} />}
      {showDetails && insight && a.analysis && (
        <CandidateInsight
          strengths={a.analysis.strengths ?? []}
          gaps={a.analysis.gaps ?? []}
          criteria={
            a.analysis.scoring
              ? scoringBars(a.analysis.scoring)
              : CRITERIA.filter((k) => typeof a.analysis?.criteria?.[k.key] === "number").map((k) => ({
                  key: k.key,
                  label: tLabels(`criterion.${k.key}`),
                  value: a.analysis?.criteria?.[k.key] ?? 0,
                }))
          }
          musts={a.analysis.scoring?.musts}
        />
      )}

      <PreviewSheet
        open={reading}
        onOpenChange={(open) => {
          setReading(open);
          // On close, not on open: being read moves the card to another tab,
          // and the sheet would go with it.
          if (!open) refreshList();
        }}
        title={name}
        subtitle={a.offer.title}
        src={cvUrl}
        kind={previewKind ?? "pdf"}
        fileName={a.cvFileName ?? undefined}
        unavailable={t("cvGone")}
      />

      <DeleteCvDialog target={{ kind: "careers", id: a.id }} name={name} open={deletingCv} onOpenChange={setDeletingCv} />

      <ActionDialog
        open={analysing}
        onOpenChange={setAnalysing}
        title={analysisFailed ? t("retryTitle", { name }) : t("analyseTitle", { name })}
        description={t("analyseText")}
        confirmLabel={analysisFailed ? t("retryAnalysis") : t("analyseConfirm")}
        pending={analyse.isPending}
        onConfirm={() => analyse.mutate()}
      />

      {chatting && a.analysis && (
        <CvChatSheet
          open={chatting}
          onOpenChange={setChatting}
          screeningId={a.analysis.screeningId}
          jobTitle={a.offer.title}
          resume={{ id: a.analysis.resumeId, score, name }}
        />
      )}

      {scheduling && (
        <ScheduleInterviewDialog
          open={scheduling}
          onOpenChange={setScheduling}
          candidate={
            score !== null && a.analysis
              ? { name, cvResumeId: a.analysis.resumeId, email: a.email }
              : { name, externalApplicationId: a.id, email: a.email }
          }
          jobTitle={a.offer.title}
        />
      )}

      {imported && <DeleteImportedDialog ids={[a.id]} name={name} open={deleting} onOpenChange={setDeleting} />}

      {canPropose && (
        <OfferLetterDialog open={proposing} onOpenChange={setProposing} applicationId={a.id} name={name} jobTitle={a.offer.title} />
      )}
      {canTest && (
        <TestDialog open={testing} onOpenChange={setTesting} applicationId={a.id} offerId={a.offer.id} name={name} jobTitle={a.offer.title} />
      )}
      {canReference && (
        <ReferencesDialog open={referencing} onOpenChange={setReferencing} applicationId={a.id} name={name} jobTitle={a.offer.title} />
      )}
      <ActionDialog
        open={verifying}
        onOpenChange={setVerifying}
        title={t("identity.title", { name })}
        description={t("identity.text", { name })}
        confirmLabel={t("identity.confirm")}
        pending={verify.isPending}
        onConfirm={() => verify.mutate()}
      />

      <ActionDialog
        open={retaining}
        onOpenChange={setRetaining}
        title={t("retainTitle", { name })}
        description={a.email ? t("retainText") : t("retainTextNoEmail")}
        confirmLabel={t("retain")}
        pending={retain.isPending}
        onConfirm={() => retain.mutate()}
      />

      <ActionDialog
        open={unretaining}
        onOpenChange={setUnretaining}
        title={t("unretainTitle", { name })}
        description={a.email ? t("unretainText") : t("unretainTextNoEmail")}
        confirmLabel={t("unretainConfirm")}
        tone="warning"
        pending={unretain.isPending}
        onConfirm={() => unretain.mutate()}
      />

      <ActionDialog
        open={refusing}
        onOpenChange={setRefusing}
        title={t("refuseTitle", { name })}
        description={a.email ? t("refuseText") : t("refuseTextNoEmail")}
        confirmLabel={t("refuse")}
        tone="warning"
        pending={refuse.isPending}
        onConfirm={() => refuse.mutate()}
      >
        {/* A word for someone who is told: with no address, nobody reads it. */}
        {a.email && (
          <Textarea value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder={t("refuseNote")} className="rounded-xl border-0 bg-page shadow-none" />
        )}
      </ActionDialog>
    </li>
  );
}

/**
 * « A déjà postulé à … »: the same e-mail or number on the business's other
 * offers, careers page or imported CV. A notice; nothing is merged.
 */
function AlsoApplied({ offers }: { offers: NonNullable<ExternalApplication["alsoApplied"]> }) {
  const t = useTranslations("offers.candidate");
  const locale = useLocale() as keyof typeof INTL_LOCALE;
  const when = (iso: string) =>
    new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { month: "long", year: "numeric" });
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-card p-3 text-xs leading-relaxed" title={t("alsoAppliedHint")}>
      <IconHistory className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        {t("alsoApplied")}{" "}
        {offers.map((o, i) => (
          <Fragment key={o.offerId}>
            {i > 0 && ", "}
            <Link href={`/app/jobs/${o.offerId}`} className="font-medium hover:underline">
              {o.offerTitle}
            </Link>{" "}
            <span className="text-muted-foreground">({when(o.appliedAt)})</span>
          </Fragment>
        ))}
      </span>
    </p>
  );
}
