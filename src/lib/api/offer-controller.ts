import type { ReferenceSummary } from "./careers-controller";
import type { TestBadge } from "./practical-test-controller";
import { appConfig } from "#/config";
import { BusinessBaseController } from "./base-controller";
import type { CvCriterion, CvScoring } from "./types";

export type OfferStatus =
  | "DRAFT"
  /** A Recruteur's offer waiting for an Administrateur (« Les offres des recruteurs doivent être validées »): hidden from candidates. */
  | "PENDING_APPROVAL"
  | "ACTIVE"
  | "PARTIALLY_FILLED"
  | "FILLED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "EXPIRED"
  | "CANCELLED";

export type EmploymentType = "MISSION" | "CDD" | "CDI" | "STAGE" | "CONSULTANT" | "INTERIM" | "APPRENTISSAGE" | "VOLONTARIAT";
export type PaymentFlow = "TASK" | "HOURLY" | "DAILY" | "MONTHLY" | "YEARLY";

export type OfferListItem = {
  id: string;
  title: string;
  status: OfferStatus;
  /** The employer closed it; null when it ended any other way. */
  closedAt?: string | null;
  scheduledAt: string | null;
  employmentType: EmploymentType;
  amount: number | null;
  /** The currency `amount` is in: the organisation's country's (USD in the DRC). */
  currency: string;
  paymentFlow: PaymentFlow | null;
  isRemote: boolean;
  city: string | null;
  countryName: string | null;
  /** Posts to fill; null when the business did not set a number (no limit, open until closed). */
  quantity: number | null;
  acceptedCount: number;
  createdAt: string;
  description: string;
  address: string | null;
};

/** VOICE: « Réponse vocale », a recording of 2 minutes at most, sent like a FILE. */
export type QuestionKind = "YES_NO" | "CHOICE" | "SHORT_TEXT" | "LONG_TEXT" | "NUMBER" | "DATE" | "FILE" | "VOICE";

/** A question the candidates answer when they apply (« Questions aux candidats »). */
export type OfferQuestion = {
  kind: QuestionKind;
  label: string;
  /** CHOICE: the answers offered. */
  options: string[];
  required: boolean;
  /** « Éliminatoire »: an answer outside `accepted` sets the application aside. */
  knockout: boolean;
  /** YES_NO: ["yes"] or ["no"]; CHOICE: some of `options`. */
  accepted: string[];
  /** Points each answer is worth (0–10), never shown to candidates; null: not scored. */
  scoring?: QuestionScoring | null;
};

/**
 * Points on a question's answers. CHOICE: one per option, in order; NUMBER:
 * the best step whose minimum the answer reaches; DATE: the best step whose
 * date the answer is on or before.
 */
export type QuestionScoring =
  | { points: number[] }
  | { yes: number; no: number }
  | { steps: { min: number | string; points: number }[] }
  | { steps: { until: string; points: number }[] };

export type Offer = OfferListItem & {
  reference: string;
  description: string;
  address: string | null;
  countryCode: string | null;
  categoryId: string | null;
  /** « Photo de l'offre »; null: the careers page's cover stands in. */
  coverUrl: string | null;
  note: string | null;
  questions: OfferQuestion[];
  /** « Refus automatique » of knocked-out candidates; null: off. Its owner alone reads it. */
  autoRefuse: AutoRefuse | null;
};

/** After `days`, a knocked-out candidate nobody in the team touched is refused with `message` (none: the usual words). */
export type AutoRefuse = { days: number; message: string | null };

/** A candidate's answer, as the business reads it (« Oui », « Non », the choice, the text). */
export type ApplicantAnswer = {
  label: string;
  kind: QuestionKind;
  /** A « Fichier » or « Réponse vocale » answer: the file's name. */
  value: string;
  /** A « Fichier » or « Réponse vocale » answer: business/me/answer-files/:fileId opens it. */
  fileId?: string | null;
  passed: boolean | null;
  /** On a scored question: its points, out of the most the question gives. */
  points?: number | null;
  maxPoints?: number | null;
};

/** A CV analysis, as both kinds of candidate carry it. */
export type CvAnalysis = {
  resumeId: string;
  screeningId: string;
  status: "QUEUED" | "SCORED" | "UNREADABLE" | "FAILED";
  score: number | null;
  summary: string | null;
  strengths?: string[];
  gaps?: string[];
  criteria?: Partial<Record<CvCriterion, number>> | null;
  /** On the offer's own criteria; absent from an older backend. */
  scoring?: CvScoring | null;
};

/** One applicant on an offer — public fields only, never a phone. */
export type OfferApplicant = {
  applicationId: string;
  status: string;
  createdAt: string;
  /** Rated by this employer already (finished missions only). */
  ratedByEmployer?: boolean;
  /** « Présélectionnée », while waiting: the business's own step. */
  shortlistedAt?: string | null;
  /** Its answers to the offer's questions; empty when it applied without them. */
  answers?: ApplicantAnswer[];
  /** A wrong answer to an « éliminatoire » question. */
  knockedOut?: boolean;
  /** Its answers' points out of 100; null when no question is scored. */
  answersScore?: number | null;
  /**
   * The CV sent with it: the Rabotka one, or the candidate's own (« CV joint »),
   * which opens once the contact is unlocked or the application retained.
   */
  cv?: { kind: "RABOTKA" } | { kind: "UPLOADED"; fileName: string; mimeType: string; available: boolean };
  /** « Supprimer le CV »: deleted by the business, the score stays. */
  cvRemoved?: boolean;
  /** « Test pratique »: where it stands, its score once handed in; absent from an older backend. */
  test?: TestBadge | null;
  /** « Références »: asked, named, answered; null when never asked, absent from an older backend. */
  references?: ReferenceSummary | null;
  /** The candidate added (or replaced) their CV since applying: it can be read again. */
  newerCv?: boolean;
  /**
   * Its CV analysis (1 « CV inclus »), in the offer's screening with the
   * careers-page CVs: what « Interroger le CV » and « Comparer » work on.
   */
  analysis?: CvAnalysis | null;
  worker: {
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    reliabilityScore: number | null;
    /** The candidate's public LinkedIn profile, sent with every application. */
    linkedinUrl: string | null;
  };
};

/** An application in the employer's inbox: the applicant and the offer it is for. */
export type ReceivedApplication = OfferApplicant & {
  offer: { id: string; title: string; scheduledAt: string | null; status: OfferStatus };
};

export type OfferInput = {
  title: string;
  description: string;
  /** ISO instant: the day of the work. Null on a CDD, CDI or stage. */
  scheduled_at: string | null;
  employment_type: EmploymentType;
  isRemote: boolean;
  countryCode?: string;
  countryName?: string;
  city?: string;
  address?: string;
  /** Null: no number of posts set. */
  quantity: number | null;
  amount?: number | null;
  /** The pay's currency: the job country's (default) or USD. */
  currency?: string;
  payment_flow?: PaymentFlow | null;
  note?: string;
  category_id: string;
  /** Replaces the offer's questions; omitted leaves them alone. */
  questions?: OfferQuestion[];
  /** null turns it off; omitted leaves it alone. */
  autoRefuse?: AutoRefuse | null;
  /** On creation only: the « Responsable du recrutement », an active member of the team. */
  hiring_manager_member_id?: string;
};

/**
 * What an offer's pay may be: the currencies it may be in for the job's
 * country (its own and USD), the one in use, and the FCFA floor the backend
 * converted into it. There is no ceiling.
 */
export type AmountRules = { currency: string; min: number; choices: string[] };

/** `nameEn`: the trade in English, when the admin gave one. */
export type JobCategory = { id: string; name: string; slug: string; nameEn: string | null };

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);

function toListItem(o: Raw): OfferListItem {
  return {
    id: String(o.id),
    title: String(o.title ?? ""),
    status: o.status as OfferStatus,
    scheduledAt: str(o.scheduled_at),
    employmentType: (o.employment_type as EmploymentType) ?? "MISSION",
    amount: o.amount == null ? null : Number(o.amount),
    currency: str(o.currency) ?? "XAF",
    paymentFlow: (o.payment_flow as PaymentFlow | null) ?? null,
    isRemote: Boolean(o.is_remote),
    city: str(o.city),
    countryName: str(o.country_name),
    quantity: o.quantity == null ? null : Number(o.quantity),
    acceptedCount: Number(o.acceptedCount ?? 0),
    closedAt: o.closedAt == null ? null : String(o.closedAt),
    createdAt: String(o.created_at ?? ""),
    description: String(o.description ?? ""),
    address: str(o.address),
  };
}

function toAutoRefuse(v: unknown): AutoRefuse | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Raw;
  return typeof r.days === "number" ? { days: r.days, message: str(r.message) } : null;
}

/**
 * The employer's offers — the same endpoints as the client app's « Mes
 * offres ». A business publishes within its plan's active-offer limit (the
 * server answers 403 with the upgrade message past it).
 */
class OfferController extends BusinessBaseController {
  async list(params: { page?: number; pageSize?: number; statuses?: OfferStatus[]; q?: string } = {}) {
    const qs = new URLSearchParams({ page: String(params.page ?? 0), pageSize: String(params.pageSize ?? 50) });
    if (params.statuses?.length) qs.set("status", params.statuses.join(","));
    if (params.q?.trim()) qs.set("q", params.q.trim());
    const res = await this.get<{ items: Raw[]; total: number }>(`/profile/job-offers?${qs}`);
    return { items: res.items.map(toListItem), total: res.total };
  }

  async detail(id: string): Promise<Offer> {
    const o = await this.get<Raw>(`/job-offers/${encodeURIComponent(id)}`);
    return {
      ...toListItem(o),
      reference: String(o.reference ?? ""),
      description: String(o.description ?? ""),
      address: str(o.address),
      countryCode: str(o.country_code),
      categoryId: str(o.category_id),
      coverUrl: str(o.cover_url),
      note: str(o.note),
      // Absent from a backend older than the questions.
      questions: Array.isArray(o.questions)
        ? (o.questions as Raw[]).map((q) => ({
            kind: q.kind as QuestionKind,
            label: String(q.label ?? ""),
            options: Array.isArray(q.options) ? (q.options as string[]) : [],
            required: q.required !== false,
            knockout: Boolean(q.knockout),
            accepted: Array.isArray(q.accepted) ? (q.accepted as string[]) : [],
            scoring: q.scoring && typeof q.scoring === "object" ? (q.scoring as QuestionScoring) : null,
          }))
        : [],
      autoRefuse: toAutoRefuse(o.autoRefuse),
    };
  }

  /** « Photo de l'offre »: replaced on its own, never with the offer's fields. */
  uploadCover(id: string, file: File): Promise<{ id: string; coverUrl: string | null }> {
    const form = new FormData();
    form.append("image", file);
    return this.post(`/business/me/job-offers/${encodeURIComponent(id)}/cover`, form);
  }

  removeCover(id: string): Promise<{ id: string; coverUrl: string | null }> {
    return this.delete(`/business/me/job-offers/${encodeURIComponent(id)}/cover`);
  }

  async applicants(id: string): Promise<OfferApplicant[]> {
    const rows = await this.get<Raw[]>(`/profile/job-offers/${encodeURIComponent(id)}/applications`);
    return rows.map((a) => {
      const w = (a.worker ?? {}) as Raw;
      return {
        applicationId: String(a.id),
        status: String(a.status),
        createdAt: String(a.created_at ?? ""),
        ratedByEmployer: Boolean(a.ratedByEmployer),
        shortlistedAt: str(a.shortlistedAt),
        knockedOut: Boolean(a.knockedOut),
        answersScore: typeof a.answersScore === "number" ? a.answersScore : null,
        answers: Array.isArray(a.answers) ? (a.answers as ApplicantAnswer[]) : [],
        cv: (a.cv as OfferApplicant["cv"]) ?? { kind: "RABOTKA" },
        analysis: (a.analysis as CvAnalysis | null) ?? null,
        // Deleted by the team; a newer CV the candidate sent since applying.
        cvRemoved: Boolean(a.cvRemoved),
        newerCv: Boolean(a.newerCv),
        // « Test pratique » and « Références »: their chips and dialogs.
        test: (a.test as OfferApplicant["test"]) ?? null,
        references: (a.references as OfferApplicant["references"]) ?? null,
        worker: {
          id: String(w.id ?? ""),
          firstName: String(w.first_name ?? ""),
          lastName: String(w.last_name ?? ""),
          avatarUrl: str(w.avatar_url),
          reliabilityScore: w.reliability_score == null ? null : Number(w.reliability_score),
          linkedinUrl: str(w.linkedin_url),
        },
      };
    });
  }

  /**
   * Every application to the employer's offers, newest first (the client
   * app's « Candidatures reçues »). The server sends the worker's phone too:
   * it is dropped here, never mapped — contact details are what an unlock sells.
   */
  async received(page = 0, pageSize = 100): Promise<{ items: ReceivedApplication[]; total: number }> {
    const res = await this.get<{ items: Raw[]; total: number }>(`/profile/received-applications?page=${page}&pageSize=${pageSize}`);
    return {
      total: res.total,
      items: res.items.map((a) => {
        const w = (a.worker ?? {}) as Raw;
        const o = (a.job_offer ?? {}) as Raw;
        return {
          applicationId: String(a.id),
          status: String(a.status),
          ratedByEmployer: Boolean(a.ratedByEmployer),
          createdAt: String(a.created_at ?? ""),
          worker: {
            id: String(w.id ?? ""),
            firstName: String(w.first_name ?? ""),
            lastName: String(w.last_name ?? ""),
            avatarUrl: str(w.avatar_url),
            reliabilityScore: w.reliability_score == null ? null : Number(w.reliability_score),
            linkedinUrl: str(w.linkedin_url),
          },
          offer: {
            id: String(o.id ?? ""),
            title: String(o.title ?? ""),
            scheduledAt: str(o.scheduled_at),
            status: (o.status as OfferStatus) ?? "ACTIVE",
          },
        };
      }),
    };
  }

  /** For the job's country (none: a remote job) and the currency picked, if any. */
  amountRules(opts: { country?: string; currency?: string } = {}): Promise<AmountRules> {
    const qs = new URLSearchParams();
    if (opts.country) qs.set("country", opts.country);
    if (opts.currency) qs.set("currency", opts.currency);
    return this.get(`/job-offers/amount-rules${qs.size ? `?${qs}` : ""}`);
  }

  /** « Repères de salaire »: null for a mission, or too few comparable offers. */
  async payBenchmark(q: PayBenchmarkQuery): Promise<PayBenchmark | null> {
    const qs = new URLSearchParams({
      category: q.category,
      employmentType: q.employmentType,
      paymentFlow: q.paymentFlow,
      currency: q.currency,
      country: q.country,
    });
    if (q.city) qs.set("city", q.city);
    const res = await this.get<{ benchmark: PayBenchmark | null }>(`/business/me/pay-benchmark?${qs}`);
    return res.benchmark;
  }

  /** PENDING_APPROVAL: a Recruteur's offer waits for an Administrateur, hidden until then. */
  create(input: OfferInput): Promise<{ id: string; reference: string; status?: OfferStatus }> {
    return this.post("/job-offers", input as unknown as Record<string, unknown>);
  }

  update(id: string, input: Partial<OfferInput>): Promise<unknown> {
    return this.patch(`/profile/job-offers/${encodeURIComponent(id)}`, input as unknown as Record<string, unknown>);
  }

  remove(id: string): Promise<unknown> {
    return this.delete(`/profile/job-offers/${encodeURIComponent(id)}`);
  }

  /** Stops recruiting: those still waiting are told. */
  close(id: string): Promise<unknown> {
    return this.post(`/job-offers/${encodeURIComponent(id)}/close`);
  }

  /** Ends a CDD, CDI or stage once its posts are taken, and opens the rating. */
  confirmHire(id: string): Promise<unknown> {
    return this.post(`/profile/job-offers/${encodeURIComponent(id)}/confirm-hire`, {});
  }

  republish(id: string, scheduledAt: string | null): Promise<unknown> {
    return this.post(`/job-offers/${encodeURIComponent(id)}/republish`, { scheduledAt });
  }

  async categories(): Promise<JobCategory[]> {
    const rows = await this.get<Raw[]>("/job-categories");
    return rows.map((c) => ({ id: String(c.id), name: String(c.name ?? ""), slug: String(c.slug ?? ""), nameEn: str(c.name_en) }));
  }
}

const controller = new OfferController();

export const listOffers = controller.list.bind(controller);
export const getOffer = controller.detail.bind(controller);
export const getOfferApplicants = controller.applicants.bind(controller);
export const listReceivedApplications = controller.received.bind(controller);
export const createOffer = controller.create.bind(controller);
export const getAmountRules = controller.amountRules.bind(controller);
export const getPayBenchmark = controller.payBenchmark.bind(controller);

export type PayBenchmarkQuery = {
  category: string;
  employmentType: EmploymentType;
  paymentFlow: PaymentFlow;
  currency: string;
  country: string;
  city?: string;
};

/**
 * What offers published on Rabotka pay for the same métier, type and period
 * (other employers', last 12 months): quartiles computed and rounded by the
 * backend; the city's when enough, else the country's.
 */
export type PayBenchmark = {
  low: number;
  median: number;
  high: number;
  offers: number;
  scope: "CITY" | "COUNTRY";
  currency: string;
  paymentFlow: PaymentFlow;
};
export const updateOffer = controller.update.bind(controller);
export const uploadOfferCover = controller.uploadCover.bind(controller);
export const removeOfferCover = controller.removeCover.bind(controller);
export const deleteOffer = controller.remove.bind(controller);
export const closeOffer = controller.close.bind(controller);
export const republishOffer = controller.republish.bind(controller);
export const confirmOfferHire = controller.confirmHire.bind(controller);
export const getJobCategories = controller.categories.bind(controller);

export const offersKey = ["offers"] as const;

/** A retained candidate's contract (PDF), made by the server if it was missing. */
export function applicationContractUrl(applicationId: string): string {
  return `${appConfig.apiUrl}/business/me/applications/${encodeURIComponent(applicationId)}/contract.pdf`;
}

/**
 * One criterion of the « Score Rabotka »: a mark 0–100 (null: Rabotka knows
 * nothing about it, so it is left out) and what it rests on.
 */
export type RulesPart =
  | { key: "trade"; mark: number | null; weight: number; matched: boolean | null }
  | { key: "experience"; mark: number | null; weight: number; direct: number; related: number }
  | {
      key: "location";
      mark: number | null;
      weight: number;
      remote: boolean;
      km: number | null;
      place: "SAME_CITY" | "SAME_COUNTRY" | "OTHER_COUNTRY" | null;
    }
  | { key: "reliability"; mark: number | null; weight: number; reliability: number | null; rating: number | null; ratings: number }
  | { key: "answers"; mark: number | null; weight: number };

/** An applicant's « Score Rabotka »: computed from their profile, with no model. */
export type RulesScore = { applicationId: string; score: number | null; parts: RulesPart[] };

/** An applicant's fit with the offer, scored in the background (like a CV). */
export type ApplicantAssessment = {
  applicationId: string;
  score: number | null;
  criteria: Partial<Record<"trade" | "experience" | "location" | "reliability", number>> | null;
  scoring?: CvScoring | null;
  summary: string | null;
  strengths: string[];
  gaps: string[];
};

/** Rabotka applications, or careers-page ones, as the business routes name them. */
export type ShortlistKind = "rabotka" | "external";

class AssessmentController extends BusinessBaseController {
  forOffer(offerId: string): Promise<{
    assessments: ApplicantAssessment[];
    pending: number;
    /** Every application's Score Rabotka; missing from an older API. */
    rules?: RulesScore[];
    /**
     * The score each card shows and the offer ranks by: the CV analysis
     * (mixed with the « Test pratique » once graded), else the Score Rabotka.
     * Missing from an older API.
     */
    cards?: { applicationId: string; score: number | null; kind: "CV_TEST" | "CV" | "RULES" | "ANSWERS" | null }[];
  }> {
    return this.get(`/business/me/offers/${encodeURIComponent(offerId)}/assessments`);
  }

  /** Refuses the applications picked, or every one still waiting, with one message. */
  refuse(
    offerId: string,
    body: { applicationIds?: string[]; externalIds?: string[]; remaining?: boolean; message?: string },
  ): Promise<{ refused: number; skipped: number }> {
    return this.post(`/business/me/offers/${encodeURIComponent(offerId)}/applications/refuse`, body);
  }

  /** « Présélectionner » one candidature (`rabotka` or `external`), or take it off. */
  shortlistOne(kind: ShortlistKind, id: string, shortlisted: boolean): Promise<{ shortlisted: boolean; shortlistedAt: string | null }> {
    const path = `/business/me/applications/${kind}/${encodeURIComponent(id)}/shortlist`;
    return shortlisted ? this.post(path) : this.delete(path);
  }

  /** The same for several candidatures of an offer; only those still waiting change. */
  shortlistMany(
    offerId: string,
    body: { rabotka?: string[]; external?: string[]; shortlisted: boolean },
  ): Promise<{ changed: number; skipped: number }> {
    return this.post(`/business/me/offers/${encodeURIComponent(offerId)}/applications/shortlist`, body);
  }

  /** CV analysis of Rabotka applicants: one, or all those not read yet (1 « CV inclus » each). */
  analyse(offerId: string, applicationId?: string): Promise<{ screeningId: string; analysed: number; left: number }> {
    const base = `/business/me/offers/${encodeURIComponent(offerId)}/applications`;
    return this.post(applicationId ? `${base}/${encodeURIComponent(applicationId)}/analyse` : `${base}/analyse`, {});
  }

  /**
   * Reads an applicant again with the CV they added since applying: the
   * score always, the CV analysis when it had one (1 « CV inclus »).
   */
  reanalyse(offerId: string, applicationId: string): Promise<{ cv: true; analysis: "started" | "no-room" | "none" }> {
    return this.post(
      `/business/me/offers/${encodeURIComponent(offerId)}/applications/${encodeURIComponent(applicationId)}/reanalyse`,
      {},
    );
  }
}

const assessments = new AssessmentController();
export const analyseApplicants = assessments.analyse.bind(assessments);
export const reanalyseApplicant = assessments.reanalyse.bind(assessments);
export const getOfferAssessments = assessments.forOffer.bind(assessments);
export const refuseApplications = assessments.refuse.bind(assessments);
export const shortlistApplication = assessments.shortlistOne.bind(assessments);
export const shortlistApplications = assessments.shortlistMany.bind(assessments);

/** The candidate's own CV sent with an application (« CV joint »). */
export function applicationCvUrl(applicationId: string): string {
  return `${appConfig.apiUrl}/business/me/applications/${encodeURIComponent(applicationId)}/cv`;
}
