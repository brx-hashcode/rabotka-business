import { BusinessBaseController } from "./base-controller";
import type { MailAttachmentRef } from "./mailbox-controller";
import type { WhatsappFileRef } from "./whatsapp-numbers-controller";
import type { CvAnalysis, EmploymentType, PaymentFlow, QuestionKind } from "./offer-controller";
import type { CandidateTestCard, TestBadge } from "./practical-test-controller";
import { postWithProgress } from "./upload-with-progress";

export type CareersCompany = {
  slug: string;
  name: string;
  logoUrl: string | null;
  categoryLabel: string;
  city: string | null;
  website: string | null;
  description: string | null;
  /** Search engines may list its pages: it kept distribution on. */
  indexable: boolean;
  coverUrl?: string | null;
  photos?: string[];
  benefits?: string[];
};

/** A partner's logo, as « Ils recrutent avec Rabotka » shows it. */
export type CareersPartner = { slug: string; name: string; logoUrl: string };

export type CareersOfferSummary = {
  reference: string;
  title: string;
  employmentType: EmploymentType;
  closesAt: string | null;
  publishedAt: string;
  isRemote: boolean;
  city: string | null;
  /** ISO 3166-1 (« CG »): the country as Google for Jobs wants it. */
  countryCode?: string | null;
  countryName: string | null;
  /** Null: no number of posts set. */
  quantity: number | null;
  /** A few lines of its text, for a card. Absent from an older backend. */
  summary?: string | null;
  /** Its own photo; null: the company's cover stands in. */
  coverUrl?: string | null;
  /** The pay, as the backend gives it; the app only formats it. */
  amount?: number | null;
  /** The currency `amount` is in (USD in the DRC, XAF/XOF in the CFA zone). */
  currency?: string;
  paymentFlow?: PaymentFlow | null;
  /** Its métier; `icon` is an emoji, `slug` picks the card's drawing. */
  category?: { name: string; icon: string | null; slug?: string } | null;
  /** Published within the last 7 days: « Nouveau ». */
  isNew?: boolean;
  /** Days left to apply, rounded up; null: no closing date. */
  closesInDays?: number | null;
};

export type CareersQuestion = {
  id: string;
  kind: QuestionKind;
  label: string;
  options: string[];
  required: boolean;
};

export type CareersOffer = CareersOfferSummary & {
  description: string;
  amount: number | null;
  currency: string;
  paymentFlow: PaymentFlow | null;
  categoryName: string | null;
  questions: CareersQuestion[];
  /** The language the offer is written in: its pages speak it. Absent from an older backend. */
  language?: "fr" | "en";
  /** « Rédaction à vérifier » is on: the form says so, and notes which answers are pasted. */
  aiSignals?: boolean;
};

export type ApplyInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  cv: File;
  website: string;
  source: string;
  answers: { questionId: string; value: string; typing?: { pasted: number } }[];
  /** « Garder ma candidature pour d'autres postes »: an opt-in. */
  poolConsent?: boolean;
  /** « Fichier » and « Réponse vocale » answers: an answer `file:<i>` is the i-th of these. */
  answerFiles?: File[];
};

/** Who applied from the public careers page: the business's side. */
export type ExternalApplication = {
  id: string;
  firstName: string;
  lastName: string;
  /** Null for an imported CV until its analysis finds them (or if that address already applied). */
  email: string | null;
  phone: string | null;
  /** Applied on the careers page, or imported by the business (source import-device / import-gmail / import-sheet). */
  origin?: "CAREERS" | "IMPORT";
  /** WITHDRAWN: the candidate withdrew it from their status page. */
  status: "PENDING" | "RETAINED" | "REFUSED" | "WITHDRAWN";
  /** A « Fichier » or « Réponse vocale » answer: `value` is the file's name, `fileId` opens it. */
  answers: {
    label: string;
    kind: CareersQuestion["kind"];
    value: string;
    fileId?: string | null;
    passed: boolean | null;
    points?: number | null;
    maxPoints?: number | null;
  }[];
  knockedOut: boolean;
  /** Its answers' points out of 100; null when no question is scored. */
  answersScore?: number | null;
  /**
   * Score Rabotka of an outside candidate: their answers' points and their
   * « Test pratique », weighted by the backend; null when neither is scored.
   */
  rulesScore?: number | null;
  /**
   * The score the card shows and the offer ranks by, from the backend: the
   * CV analysis, mixed with the test once graded; before the analysis, the
   * Score Rabotka. `scoreKind` says which; null when nothing is scored.
   */
  score?: number | null;
  scoreKind?: "CV_TEST" | "CV" | "RULES" | "ANSWERS" | "BASIC" | null;
  /** The CV read without AI, until an analysis: null until read, absent from an older backend. */
  basicCv?: BasicCv | null;
  /** That reading comes within a minute. */
  basicCvPending?: boolean;
  /** « Test pratique »: where it stands; its points once handed in. */
  test?: TestBadge | null;
  /** Where they came from: google, jooble, qr… Null before it was tracked. */
  source: string | null;
  hasCv: boolean;
  /** « Supprimer le CV »: deleted by the business, the score stays. */
  cvRemoved?: boolean;
  /** Null for a candidate imported from a spreadsheet, until « Ajouter un CV ». */
  cvFileName: string | null;
  cvMimeType: string | null;
  createdAt: string;
  viewedAt: string | null;
  /** « Présélectionnée », while waiting: the business's own step. */
  shortlistedAt?: string | null;
  /** When the candidate withdrew it; absent from an older backend. */
  withdrawnAt?: string | null;
  offer: { id: string; title: string; status: string };
  /**
   * « A déjà postulé à … »: the same e-mail or number on the business's other
   * offers, newest first, at most three. Absent from an older backend.
   */
  alsoApplied?: { offerId: string; offerTitle: string; appliedAt: string }[];
  /** « Vérifier l'identité »: the latest request's outcome; null when never asked, absent from an older backend. */
  identity?: CandidateIdentity | null;
  /** « Recommandé par … »: who among the staff brought them; absent from an older backend. */
  referrer?: string | null;
  /** « Proposition d'emploi »: the latest one's state; null when none, absent from an older backend. */
  offerLetter?: OfferLetterStatus | null;
  /** « Références »: asked, named, answered; null when never asked, absent from an older backend. */
  references?: ReferenceSummary | null;
  /** Once the business asked for it: the score lives in Analyse de CV. */
  analysis: CvAnalysis | null;
  /** Queued or being read, though no analysis shows yet: its score is on its way. */
  analysisQueued?: boolean;
  /**
   * « Rédaction à vérifier »: hints that the answers or the CV are not the
   * candidate's own words. Never scored; null when none, absent from an
   * older backend.
   */
  signals?: WritingSignals | null;
};

/** What a CV's text says about the offer, found without AI. */
export type BasicCv = {
  /** False: a photo or a scan, for the AI analysis only. */
  readable: boolean;
  marks: { key: "trade" | "skills" | "keywords" | "experience" | "location"; mark: number }[];
  /** The offer's skills the CV names, and those it does not. */
  found: { fr: string; en: string }[];
  missing: { fr: string; en: string }[];
  /** In months; null when the offer asks for none or the CV shows none. */
  experience: { found: number; asked: number } | null;
};

/** Why a text may be an AI's: its own words, and what they show. */
export type AiReason = { quote: string; why: string };

export type WritingSignals = {
  answers: {
    label: string;
    /** Share pasted, out of 100; null when typed, or not worth saying. */
    pasted: number | null;
    /** Candidates of the offer who gave nearly the same answer. */
    similarTo: { applicationId: string; name: string; percent: number }[];
    /** Null when it does not read as an AI's. */
    ai: AiReason[] | null;
  }[];
  cv: AiReason[] | null;
};

/** The business only ever learns one of these: never the data nor the reason. */
export type CandidateIdentityStatus = "REQUESTED" | "VERIFIED" | "TO_REVIEW" | "NOT_VERIFIED";

export type CandidateIdentity = {
  status: CandidateIdentityStatus;
  requestedAt: string;
  /** The candidate has until then to answer. */
  expiresAt: string;
  decidedAt: string | null;
};

/** CANCELLED: taken back by the business, or the application ended first. */
export type OfferLetterStatus = "SENT" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "CANCELLED";
/** « Proposition d'emploi », as both sides read it. */
export type OfferLetter = {
  id: string;
  status: OfferLetterStatus;
  sentAt: string;
  expiresAt: string;
  answeredAt: string | null;
  position: string;
  contractType: EmploymentType;
  /** yyyy-mm-dd; null: « à convenir ». */
  startDate: string | null;
  /** Worded by the backend in the letter's language; null: « à convenir ». */
  pay: string | null;
  amount: number | null;
  currency: string;
  paymentFlow: PaymentFlow | null;
  conditions: string | null;
  /** The terms an offer letter usually states; null: not stated. Absent from an older backend. */
  hours?: string | null;
  probation?: string | null;
  paidLeave?: string | null;
  benefits?: string | null;
  /** Who signed it for the business. */
  signerName?: string | null;
  /** The candidate's word with their answer; the business's eyes only. */
  message: string | null;
};

export type BusinessOfferLetter = {
  current: OfferLetter | null;
  /** What a new one starts from: the offer's terms. */
  draft: {
    position: string;
    contractType: EmploymentType;
    amount: number | null;
    currency: string;
    paymentFlow: PaymentFlow | null;
    expiresInDays: number;
  };
  /** Why none can be sent now; null: it can. */
  blocked: string | null;
};

export type OfferLetterInput = {
  position: string;
  contractType: EmploymentType;
  startDate?: string | null;
  amount?: number | null;
  paymentFlow?: PaymentFlow | null;
  conditions?: string | null;
  hours?: string | null;
  probation?: string | null;
  paidLeave?: string | null;
  benefits?: string | null;
  expiresInDays?: number;
};

export const offerLetterKey = (applicationId: string) => ["offer-letter", applicationId];

/** « Le réembaucheriez-vous ? » */
export type ReferenceRehire = "YES" | "MAYBE" | "NO";
export type ReferenceStatus = "REQUESTED" | "ANSWERED" | "DECLINED" | "EXPIRED" | "CANCELLED";

export type ReferenceSummary = { asked: number; named: number; answered: number; yes: number; maybe: number; no: number };

/** A referee as the business reads them, with their answers (never shown to the candidate). */
export type BusinessReference = {
  id: string;
  name: string;
  email: string;
  relationship: string;
  company: string | null;
  status: ReferenceStatus;
  rehire: ReferenceRehire | null;
  /** Each free answer with the question as it was asked; null: not answered. */
  answers: { question: string; answer: string | null }[] | null;
  answeredAt: string | null;
  expiresAt: string;
};

export type BusinessReferences = {
  /** `questions`: the free ones sent, after « Retravailleriez-vous avec… ? » (always asked). */
  request: { count: number; askedAt: string; questions: string[] } | null;
  /** What the dialog starts from, in the offer's language. */
  defaultQuestions: string[];
  references: BusinessReference[];
  summary: ReferenceSummary | null;
  /** Why « Demander des références » is unavailable; null: it is. */
  blocked: string | null;
};

export const referencesKey = (applicationId: string) => ["references", applicationId];

/** Whose references: a careers-page candidate's, or a Rabotka applicant's. */
export type ReferencesKind = "careers" | "rabotka";

const referencesPath = (id: string, kind: ReferencesKind) =>
  `/business/me/${kind === "careers" ? "external-applications" : "applications"}/${encodeURIComponent(id)}/references`;

/** On the candidate's status page: who they named and whether it is done, never what was said. */
export type CandidateReferences = {
  asked: number;
  references: { name: string; relationship: string; company: string | null; status: "WAITING" | "DONE" | "CLOSED" }[];
  /** How many more they may name now. */
  room: number;
};

export type RefereeInput = { name: string; email: string; relationship: string; company?: string };

/** A referee's page (their link). */
export type RefereeView = {
  refereeName: string;
  relationship: string;
  candidateName: string;
  jobTitle: string;
  business: { name: string; logoUrl: string | null };
  language: "fr" | "en";
  /** The recruiter's free questions, after « Retravailleriez-vous avec… ? ». */
  questions: string[];
  state: "OPEN" | "DONE" | "CLOSED";
};

/** `answers`: one per question, in order; "" when left blank. */
export type ReferenceAnswerInput = { rehire: ReferenceRehire; answers: string[] };

export const refereeKey = (token: string) => ["referee", token];

export const externalApplicationsKey = ["external-applications"];

/**
 * An outside candidate's status page (`/careers/status/<lien>`), in their
 * words: « Présélectionnée » is never among them.
 */
export type CandidateStatus = "RECEIVED" | "REVIEWING" | "RETAINED" | "NOT_RETAINED" | "CLOSED" | "WITHDRAWN";

export type CandidateStatusView = {
  firstName: string;
  appliedAt: string;
  status: CandidateStatus;
  /** When it was decided or withdrawn. */
  decidedAt: string | null;
  /** « Retirer ma candidature »: only while nobody has decided. */
  canWithdraw: boolean;
  /** The offer's language: the page speaks it. */
  language: "fr" | "en";
  business: { name: string; slug: string | null; logoUrl: string | null };
  offer: { title: string; reference: string; city: string | null; isRemote: boolean };
  interviews: {
    startsAt: string;
    durationMinutes: number;
    mode: "IN_PERSON" | "PHONE" | "VIDEO";
    /** On site only: a video link stays in its invitation e-mail. */
    location: string | null;
    status: "PENDING" | "CONFIRMED" | "DECLINED" | "RESCHEDULE_REQUESTED";
  }[];
  /**
   * « Vérifier l'identité » asked by the business. Never says whether a
   * number has an account: anyone holding the link could type one.
   */
  identity?: {
    status: "REQUESTED" | "ANSWERED";
    expiresAt: string;
    lastSentAt: string | null;
    sendsLeftToday: number;
    /** The number they applied with, to start from. */
    phone: string | null;
  } | null;
  /** « Proposition d'emploi »: the latest one not taken back; absent from an older backend. */
  offerLetter?: OfferLetter | null;
  /** « Références » asked by the business; null: none; absent from an older backend. */
  references?: CandidateReferences | null;
  /** « Test pratique »: one to take, or taken; never the score. */
  test?: CandidateTestCard | null;
};

export const candidateStatusKey = (token: string) => ["candidate-status", token];

/** A business's public careers page (`public/careers/*`): no session. */
class CareersController extends BusinessBaseController {
  companies(): Promise<(CareersCompany & { openOffers: number })[]> {
    return this.get("/public/careers");
  }

  company(slug: string): Promise<{ company: CareersCompany; offers: CareersOfferSummary[] }> {
    return this.get(`/public/careers/${encodeURIComponent(slug)}`);
  }

  offer(slug: string, reference: string): Promise<{ company: CareersCompany; offer: CareersOffer }> {
    return this.get(`/public/careers/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}`);
  }

  /** Sent with progress (`onProgress`, 0 to 1): the CV and the answers' files can take a while on a phone. */
  apply(
    slug: string,
    reference: string,
    { cv, answers, poolConsent, answerFiles = [], ...fields }: ApplyInput,
    onProgress?: (fraction: number) => void,
  ): Promise<{ sent: boolean; statusUrl?: string | null }> {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append("consent", "true");
    if (poolConsent) form.append("poolConsent", "true");
    form.append("answers", JSON.stringify(answers));
    form.append("cv", cv);
    for (const file of answerFiles) form.append("answerFiles", file);
    const path = `/public/careers/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}/apply`;
    return postWithProgress(this.getApiUrl(path), form, onProgress);
  }

  /** The candidate's status page, from the link in each e-mail. */
  candidateStatus(token: string): Promise<CandidateStatusView> {
    return this.get(`/public/careers/status/${encodeURIComponent(token)}`);
  }

  /** « Retirer ma candidature », while nobody has decided. */
  withdrawApplication(token: string): Promise<CandidateStatusView> {
    return this.post(`/public/careers/status/${encodeURIComponent(token)}/withdraw`);
  }

  /** « Recevoir la demande sur WhatsApp »: the same answer whether or not the number has an account. */
  /** « J'accepte » / « Je refuse »: the status page as it now stands. */
  answerOfferLetter(token: string, accept: boolean, message?: string): Promise<CandidateStatusView> {
    return this.post(`/public/careers/status/${encodeURIComponent(token)}/offer-letter`, { accept, message: message || undefined });
  }

  /** The candidate names referees: the status page as it now stands. */
  addReferences(token: string, referees: RefereeInput[]): Promise<CandidateStatusView> {
    return this.post(`/public/careers/status/${encodeURIComponent(token)}/references`, { referees });
  }

  referee(token: string): Promise<RefereeView> {
    return this.get(`/public/references/${encodeURIComponent(token)}`);
  }

  answerReference(token: string, input: ReferenceAnswerInput): Promise<RefereeView> {
    return this.post(`/public/references/${encodeURIComponent(token)}`, input);
  }

  declineReference(token: string): Promise<RefereeView> {
    return this.post(`/public/references/${encodeURIComponent(token)}/decline`);
  }

  sendIdentityRequest(token: string, phone: string): Promise<CandidateStatusView["identity"]> {
    return this.post(`/public/careers/status/${encodeURIComponent(token)}/identity`, { phone });
  }

  /** « Recevoir les nouvelles offres »: the métiers the form offers. */
  alertOptions(slug: string): Promise<{ categories: { id: string; name: string }[] }> {
    return this.get(`/public/careers/${encodeURIComponent(slug)}/alerts`);
  }

  /** Sends the confirmation e-mail; the same answer whether or not the address was signed up. */
  subscribeAlert(slug: string, body: { email: string; categoryId?: string }): Promise<{ sent: boolean }> {
    return this.post(`/public/careers/${encodeURIComponent(slug)}/alerts`, body);
  }

  /** From the confirmation e-mail. */
  confirmAlert(token: string): Promise<{ confirmed: boolean; businessName: string; slug: string | null }> {
    return this.post(`/public/careers/alerts/${encodeURIComponent(token)}/confirm`);
  }

  /** « Ne plus recevoir ces e-mails ». */
  stopAlert(token: string): Promise<{ stopped: boolean; businessName: string | null }> {
    return this.post(`/public/careers/alerts/${encodeURIComponent(token)}/stop`);
  }

  /** « Retirer ma candidature de sa liste », from the confirmation e-mail. */
  withdrawFromPool(token: string): Promise<{ withdrawn: boolean; jobTitle: string }> {
    return this.post(`/public/careers/pool/withdraw/${encodeURIComponent(token)}`);
  }

  /** All of the business's (the newest 500), or one offer's. */
  listExternal(offerId?: string): Promise<ExternalApplication[]> {
    return this.get(`/business/me/external-applications${offerId ? `?offerId=${encodeURIComponent(offerId)}` : ""}`);
  }

  /** One candidate, or the offer's not yet read. Each CV uses one « CV inclus ». */
  analyseExternal(offerId: string, applicationId?: string, retry = false): Promise<{ screeningId: string; analysed: number; left: number }> {
    return this.post("/business/me/external-applications/analyse", {
      offerId,
      ...(applicationId ? { applicationId } : {}),
      // « Réessayer »: one whose analysis failed, without the automatic retry's wait.
      ...(retry ? { retry: true } : {}),
    });
  }

  retainExternal(id: string): Promise<unknown> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/retain`);
  }

  /** « Vérifier l'identité »: the candidate is asked by e-mail; uses one of the plan's checks. */
  getOfferLetter(id: string): Promise<BusinessOfferLetter> {
    return this.get(`/business/me/external-applications/${encodeURIComponent(id)}/offer-letter`);
  }

  sendOfferLetter(id: string, input: OfferLetterInput): Promise<BusinessOfferLetter> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/offer-letter`, input);
  }

  /** `kind`: a careers-page candidate's (the default), or a Rabotka applicant's. */
  getReferences(id: string, kind: ReferencesKind = "careers"): Promise<BusinessReferences> {
    return this.get(referencesPath(id, kind));
  }

  /** « Demander des références »: told by e-mail (careers page), or in the app and on WhatsApp (Rabotka). */
  /** `questions` omitted: kept as they are (the defaults on a first ask). */
  askReferences(id: string, count: number, questions?: string[], kind: ReferencesKind = "careers"): Promise<BusinessReferences> {
    return this.post(referencesPath(id, kind), {
      count,
      ...(questions ? { questions } : {}),
    });
  }

  cancelOfferLetter(id: string): Promise<BusinessOfferLetter> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/offer-letter/cancel`);
  }

  requestIdentity(id: string): Promise<CandidateIdentity> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/identity`);
  }

  /** Takes a retention back: the candidate waits again, and is told by e-mail. */
  unretainExternal(id: string): Promise<unknown> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/unretain`);
  }

  /**
   * CVs the business has (its computer, its mailbox) made candidates of an
   * offer: read and ranked with the others. Each uses one « CV inclus ».
   */
  importCvs(
    offerId: string,
    files: File[],
    mailAttachments: MailAttachmentRef[] = [],
    whatsappFiles: WhatsappFileRef[] = [],
  ): Promise<{ imported: number }> {
    const form = new FormData();
    form.append("offerId", offerId);
    for (const file of files) form.append("files", file);
    if (mailAttachments.length) form.append("mailAttachments", JSON.stringify(mailAttachments));
    if (whatsappFiles.length) form.append("whatsappFiles", JSON.stringify(whatsappFiles));
    return this.post("/business/me/external-applications/import", form);
  }

  /** Takes imported CVs off their offer (never an application; a retained one is kept). */
  deleteImported(ids: string[]): Promise<{ deleted: number; kept: number }> {
    return this.post("/business/me/external-applications/delete", { ids });
  }

  refuseExternal(id: string, message?: string): Promise<unknown> {
    return this.post(`/business/me/external-applications/${encodeURIComponent(id)}/refuse`, message ? { message } : {});
  }
}

const controller = new CareersController();

export const getCareersCompanies = controller.companies.bind(controller);
export const getCareersCompany = controller.company.bind(controller);
export const getCareersOffer = controller.offer.bind(controller);
export const applyToOffer = controller.apply.bind(controller);
export const withdrawFromPool = controller.withdrawFromPool.bind(controller);
export const getAlertOptions = controller.alertOptions.bind(controller);
export const subscribeToAlerts = controller.subscribeAlert.bind(controller);
export const confirmAlert = controller.confirmAlert.bind(controller);
export const stopAlert = controller.stopAlert.bind(controller);
export const getCandidateStatus = controller.candidateStatus.bind(controller);
export const withdrawApplication = controller.withdrawApplication.bind(controller);
export const sendIdentityRequest = controller.sendIdentityRequest.bind(controller);
export const requestCandidateIdentity = controller.requestIdentity.bind(controller);
export const getOfferLetter = controller.getOfferLetter.bind(controller);
export const sendOfferLetter = controller.sendOfferLetter.bind(controller);
export const cancelOfferLetter = controller.cancelOfferLetter.bind(controller);
export const answerOfferLetter = controller.answerOfferLetter.bind(controller);
export const getReferences = controller.getReferences.bind(controller);
export const askReferences = controller.askReferences.bind(controller);
export const addReferences = controller.addReferences.bind(controller);
export const getReferee = controller.referee.bind(controller);
export const answerReference = controller.answerReference.bind(controller);
export const declineReference = controller.declineReference.bind(controller);
export const listExternalApplications = controller.listExternal.bind(controller);
export const analyseExternalApplications = controller.analyseExternal.bind(controller);
export const retainExternalApplication = controller.retainExternal.bind(controller);
export const refuseExternalApplication = controller.refuseExternal.bind(controller);
export const unretainExternalApplication = controller.unretainExternal.bind(controller);
export const importOfferCvs = controller.importCvs.bind(controller);
export const deleteImportedCvs = controller.deleteImported.bind(controller);
