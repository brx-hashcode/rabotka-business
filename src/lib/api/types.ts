import type { OfferStatus } from "./offer-controller";

/**
 * The signed-in person, as `auth/mobile/verify-otp` returns them
 * (MobileSessionUser in rabotka-backend). Snake case: it is the backend's own
 * shape, passed through unchanged.
 */
export type SessionUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
  avatar_url: string | null;
  profile_type: string;
  description: string;
  domains: { id: string; name: string }[];
};

export type Paginated<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};

/** The papers shown to a category: none is required, the usual ones first. */
export type DocumentList = {
  recommended: string[];
  optional: string[];
  /**
   * The papers to send to sign up: every group, one paper of each
   * (`[["ARRETE", "RECEPISSE"], ["STATUTS"]]`: the arrêté or the récépissé,
   * and the statuts).
   */
  required: string[][];
  /** For a school or a clinic: the groups once its legal form is chosen. */
  requiredByLegalForm?: Record<string, string[][]>;
};

/** One official identifier field, in the country's words; null: none there. */
export type IdentifierField = { label: string; placeholder?: string } | null;

/**
 * `GET public/business/catalog?country=` (businessCatalog in rabotka-backend):
 * one country's papers and identifiers, and the countries to choose from.
 */
export type BusinessCatalog = {
  country: string;
  countries: { code: string; name: string }[];
  categories: {
    value: string;
    label: string;
    legalForms: string[];
    documents: DocumentList;
  }[];
  legalForms: { value: string; label: string }[];
  /** Labelled in the country's words (NIU, NIF…). */
  documentTypes: { value: string; label: string }[];
  identifiers: {
    registrationNumber: IdentifierField;
    taxId: IdentifierField;
    statisticalId: IdentifierField;
  };
  sizes: string[];
};

/** `POST profile/kyc-upload`: the stored file. `url` is a preview that expires. */
export type UploadedFile = { url: string; key: string };

export type BusinessSignUpBody = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  countryCode: string;
  city?: string;
  profileType: "EMPLOYER";
  readAndApprovedPolicies: true;
  signupToken: string;
  business: {
    name: string;
    category: string;
    legalForm?: string;
    size?: string;
    registrationNumber?: string;
    taxId?: string;
    statisticalId?: string;
    /** Absent for an organisation that works online only. */
    address?: string;
    email?: string;
    phone?: string;
    website?: string;
    description?: string;
    documents: {
      documentType: string;
      url: string;
      key: string;
      fileName?: string;
    }[];
  };
};

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type BusinessDocumentVersion = {
  id: string;
  documentType: string;
  label: string;
  fileName: string | null;
  mimeType: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  createdAt: string;
  verifiedAt: string | null;
};

/** `GET business/me` (the same shape the admin reviews). */
export type MyBusiness = {
  id: string;
  name: string;
  /** Its public careers page: /careers/<publicSlug>. */
  publicSlug: string | null;
  /** The account's profile picture, used as the logo. */
  logoUrl: string | null;
  category: string;
  categoryLabel: string;
  legalForm: string | null;
  legalFormLabel: string | null;
  size: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  statisticalId: string | null;
  /** Null for an organisation that works online only. */
  address: string | null;
  countryCode: string | null;
  countryName: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
  /** Its open offers go to Google and the job sites. */
  distributeOffers: boolean;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  /** The person who opened the account and signs in with it. */
  owner?: {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
    directPhone: string | null;
    createdAt: string;
  };
  /** The current papers, each with what it replaced (newest first). */
  documents: (BusinessDocumentVersion & {
    resubmitted: boolean;
    previousVersions: BusinessDocumentVersion[];
  })[];
  /** The papers recommended for its country and type, and those not sent. */
  recommendedDocuments: { type: string; label: string }[];
  missingRecommended: { type: string; label: string }[];
};

/** `PATCH business/me`: only what changed; null empties an optional field. */
export type UpdateMyBusiness = Partial<{
  name: string;
  category: string;
  legalForm: string | null;
  size: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  statisticalId: string | null;
  address: string;
  countryCode: string;
  city: string | null;
  website: string | null;
  description: string | null;
  distributeOffers: boolean;
}>;

export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED";
export type BillingPeriod = "TRIAL" | "MONTHLY" | "ANNUAL";

/** A business plan (`GET business/plans`). Null quota: unlimited. */
export type BusinessPlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  monthlyPriceFcfa: number;
  annualPriceFcfa: number;
  unlocksPerPeriod: number | null;
  activeOffersLimit: number | null;
  /** CVs the AI sorting reads per period. Null: unlimited; 0: not in the plan. */
  cvScreeningsPerPeriod: number | null;
  cvBatchMax: number;
  cvFileMaxMb: number;
  cvRetentionDays: number;
  cvChatQuestions: number;
  includesPreselection: boolean;
  priorityVisibility: boolean;
  /** « Publier sur LinkedIn » from Rabotka. Absent before the service. */
  linkedinPosting?: boolean;
  /** « Exports RH »: candidates, staff register. Absent before the service. */
  hrExports?: boolean;
  /** « Visio dans Rabotka »: link made in Rabotka, guests, transcription. Absent before the service. */
  videoInterviews?: boolean;
  /** Team places, the account holder aside. Null: unlimited; 0: none. Absent before the team. */
  adminsLimit?: number | null;
  recruitersLimit?: number | null;
  reviewersLimit?: number | null;
  /** Made for this business alone (« sur mesure »). */
  custom?: boolean;
};

/** The AI features a trial may leave out until a paid plan. */
export type TrialAiFeature = "cvAnalysis" | "cvChat" | "offerWriter";

export type SubscriptionPeriod = {
  id: string;
  planName: string;
  planCode: string;
  status: SubscriptionStatus;
  billingPeriod: BillingPeriod;
  startsAt: string;
  endsAt: string;
  unlocksUsed: number;
  paid: boolean;
  granted: boolean;
};

/** `GET business/me/subscription`. */
export type MySubscription = {
  entitlements: {
    plan: { id: string; code: string; name: string } | null;
    status: SubscriptionStatus | null;
    endsAt: string | null;
    /** When the counters start again (each month of an annual plan); null: at `endsAt`. Absent from an older backend. */
    countersResetAt?: string | null;
    unlocksRemaining: number | null;
    unlocksQuota: number | null;
    unlocksUsed: number;
    /** Offers the plan lets the business publish per period. Null: unlimited. */
    activeOffersLimit: number | null;
    /** Offers online right now (information only). */
    activeOffers: number;
    /** Has published at least once, whatever became of the offer since. */
    hasPublishedOffer: boolean;
    /** Offers published this period (absent from a backend before the per-period rule). */
    offersPublished?: number;
    offersRemaining?: number | null;
    /** CVs the AI sorting may still read this period. Null: unlimited; 0: none. */
    cvRemaining: number | null;
    cvQuota: number | null;
    cvUsed: number;
    cvBatchMax: number;
    cvFileMaxMb: number;
    cvRetentionDays: number;
    /** Questions about one analysed CV; 0: no chat. */
    cvChatQuestions: number;
    /** Offers the AI may still write this period (« Rédiger avec l'IA »). Null: unlimited; 0: none. */
    offerDraftsRemaining: number | null;
    offerDraftsQuota: number | null;
    /** « Vérifier l'identité » requests left this period. Null: unlimited; 0: none. Absent from an older backend. */
    identityChecksRemaining?: number | null;
    identityChecksQuota?: number | null;
    identityChecksUsed?: number;
    /** « Test pratique » sent to outside candidates this period. Null: unlimited. */
    testsRemaining?: number | null;
    testsQuota?: number | null;
    testsUsed?: number;
    includesPreselection: boolean;
    priorityVisibility: boolean;
    /** « Publier sur LinkedIn » from Rabotka (the share link is open to all). */
    linkedinPosting?: boolean;
    /** « Exports RH »: candidates, staff register. */
    hrExports?: boolean;
    /** « Visio dans Rabotka »: link made in Rabotka, guests, transcription. */
    videoInterviews?: boolean;
    /** Team places and who fills them now (invited or active), the holder aside. Absent before the team. */
    adminsLimit?: number | null;
    recruitersLimit?: number | null;
    reviewersLimit?: number | null;
    admins?: number;
    recruiters?: number;
    reviewers?: number;
    /** AI features the plan has but the running trial leaves out (their quotas read 0). */
    trialLocked?: TrialAiFeature[];
    /**
     * Units bought in packs, not used nor expired: spent once the plan's own
     * are, and already counted in the `*Remaining` above. Absent before packs.
     */
    credits?: { cv: number; offers: number; contacts: number; offerDrafts: number };
  };
  upcoming: SubscriptionPeriod[];
  history: SubscriptionPeriod[];
  plans: BusinessPlan[];
  trialUsed: boolean;
};

/** One mobile-money network the active gateway charges (`GET payment-gateways`). */
export type PaymentOperator = {
  code: string;
  label: string;
  country?: string;
  countryName?: string;
  /** The gateway's flag image for the country. */
  countryFlag?: string;
  dialCode?: string;
  logo?: string;
  /** What the network is charged in: XAF, XOF, USD (DRC), KES… */
  currency?: string;
  decimals?: number;
  minAmount?: number;
  maxAmount?: number;
};

/**
 * `GET payment-currency/:country/prices`: XAF prices in a country's currency,
 * converted and rounded by the backend exactly as checkout charges them.
 */
export type LocalPrices = {
  country: string;
  currency: string;
  asOf: string | null;
  prices: { xaf: number; amount: number }[];
};

export type PaymentGateways = {
  active: string | null;
  gateways: { key: string; label: string; requiresOperator: boolean; operators: PaymentOperator[] }[];
};

/** `GET pay/:token` (fails once the request is paid; a refused one is still served). */
export type PaymentByToken = {
  id: string;
  status: "PENDING" | "PROCESSING" | "APPROVED" | "REJECTED";
  gateway: string | null;
  /** The price, in XAF. */
  amount: number | null;
  /** What that price costs in each currency on offer: the chosen network's is charged. */
  prices?: { currency: string; amount: number }[];
  description: string | null;
  payerCountry?: string | null;
  /** Why the last attempt was refused: the operator's code (INSUFFICIENT_BALANCE…). */
  failureCode?: string | null;
  /** The same, said to the payer; null when the operator gave no reason worth telling. */
  failureReason?: string | null;
};

/** `GET business/me/stats`: recruitment figures, each with the previous period. */
export type StatsPeriod = 7 | 30 | 90;
export type BusinessStats = {
  period: { days: StatsPeriod; from: string; to: string };
  offers: { open: number; total: number; openPositions: number; published: number; publishedPrevious: number };
  applications: { received: number; receivedPrevious: number; toReview: number; overdue: number; perOffer: number | null };
  hires: { count: number; previous: number };
  funnel: { received: number; viewed: number; hired: number; started: number; completed: number };
  timing: {
    firstApplicantHours: number | null;
    firstApplicantHoursPrevious: number | null;
    responseHours: number | null;
    responseHoursPrevious: number | null;
    timeToHireDays: number | null;
    timeToHireDaysPrevious: number | null;
  };
  quality: {
    fillRate: number | null;
    positionsProposed: number;
    positionsFilled: number;
    noShowRate: number | null;
    missionsEnded: number;
    ratingGiven: number | null;
    ratingsGivenCount: number;
    ratingReceived: number | null;
    ratingsReceivedCount: number;
  };
  contacts: { unlocked: number; unlockedPrevious: number };
  series: { date: string; applications: number; hires: number }[];
  topOffers: {
    id: string;
    title: string;
    status: OfferStatus;
    quantity: number | null;
    hired: number;
    applications: number;
    toReview: number;
    createdAt: string;
  }[];
  categories: { name: string; applications: number }[];
  /** This period's candidates and hires per source; absent from an older backend. */
  sources?: { source: string; received: number; hired: number }[];
  /** « Cooptation »: the staff who brought the most this period, hires first; absent from an older backend. */
  referrers?: { name: string; received: number; hired: number }[];
};

/** `GET business/me/contacts`: a worker whose contact the business unlocked. */
export type ContactedProfile = {
  workerId: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  /** The number WhatsApp runs on. */
  phone: string;
  /** A number for calls, when it is not the WhatsApp one. */
  directPhone?: string | null;
  email: string | null;
  city: string | null;
  categoryName: string | null;
  unlockedAt: string;
  origin: "MISSION" | "DIRECT" | string;
  offers: { id: string; title: string }[];
};

/** « Analyse de CV » (`business/me/cv-screenings`). */
export type CvResumeStatus = "QUEUED" | "SCORED" | "UNREADABLE" | "FAILED";
export type CvCriterion = "skills" | "experience" | "training" | "location" | "languages";

export type CvScreeningSummary = {
  id: string;
  jobTitle: string;
  offerId: string | null;
  status: "PROCESSING" | "DONE";
  createdAt: string;
  /** When the files and contact details go; the scores stay. */
  expiresAt: string;
  /** Its offer takes candidates: its CVs do not expire meanwhile. */
  recruiting?: boolean;
  purged: boolean;
  total: number;
  done: number;
  scored: number;
  bestScore: number | null;
  /** The name the best CV gives, when it gives one. */
  bestCandidate: string | null;
  averageScore: number | null;
  /** Scored CVs per verdict: ≥80, 60–79, 40–59, <40. */
  bands: { very: number; good: number; partial: number; low: number };
};

/** Where a mark was read: the CV's own words, or an answer's. */
export type CvQuote = { text: string; from: "CV" | "ANSWER" };

/** « Pourquoi ce score », on the offer's own criteria. Null: scored by the previous method. */
export type CvScoring = {
  gridId: string;
  version: number;
  missing: number;
  criteria: {
    key: string;
    family: string;
    label: string;
    importance: number;
    /** Null: the CV does not show it; it counts 0. */
    mark: number | null;
    points: number;
    max: number;
    quote: CvQuote | null;
    asked?: { label: string; found: boolean; quote: CvQuote | null }[];
  }[];
  musts: { key: string; family: string; label: string; status: "MET" | "MISSING" | "UNCLEAR"; quote: CvQuote | null }[];
};

export type CvResume = {
  id: string;
  /**
   * The Rabotka application this CV was analysed for: its interview goes on
   * the application (profile e-mail, in-app notice), not on the CV.
   */
  applicationId?: string | null;
  /** 1 for the best scored CV; null until scored, or when it could not be read. */
  rank: number | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  hasFile: boolean;
  /** « Supprimer le CV »: deleted by the business, the score stays. */
  removed?: boolean;
  status: CvResumeStatus;
  score: number | null;
  criteria: Partial<Record<CvCriterion, number>> | null;
  /** Absent from an older backend. */
  scoring?: CvScoring | null;
  summary: string | null;
  strengths: string[];
  gaps: string[];
  candidate: {
    name: string | null;
    currentTitle: string | null;
    city: string | null;
    yearsExperience: number | null;
    email: string | null;
    phone: string | null;
    /** The jobs the CV lists (absent for a CV analysed before). */
    experiences?: CvExperience[];
    /** Every month worked, jobs held at the same time counted once. */
    experienceMonths?: number | null;
    /** Full-time months related to the post. */
    relevantMonths?: number | null;
  } | null;
  error: string | null;
};

/** One job of a CV, as the analysis read it. */
export type CvExperience = {
  title: string;
  employer: string | null;
  /** `YYYY-MM`. */
  start: string | null;
  end: string | null;
  current: boolean;
  type: "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "FREELANCE" | "VOLUNTEER" | "UNKNOWN";
  relevance: "HIGH" | "PARTIAL" | "NONE";
  months: number | null;
};

export type CvScreening = CvScreeningSummary & { jobText: string; resumes: CvResume[] };

/** A business's conversation about one analysed CV. */
export type CvChatMessage = { id: string; role: "user" | "assistant"; content: string; createdAt: string };
export type CvChat = {
  messages: CvChatMessage[];
  /** Questions the plan allows per CV, and those left for this one. */
  limit: number;
  remaining: number;
  /** False once the CV is gone for good: the conversation stays readable, no new question. */
  available: boolean;
  /** Why, when it is one CV's conversation. */
  reason?: CvGoneReason | null;
};

/** Deleted by the business, gone at the end of its time, or a scan nobody could read. */
export type CvGoneReason = "removed" | "expired" | "unreadable";

/** A conversation comparing 2 to 5 CVs of one analysis (one per selection). */
export type CvComparison = CvChat & {
  id: string;
  resumeIds: string[];
  /** Those that cannot be compared any more; the others are. */
  missing?: { resumeId: string; name: string; reason: CvGoneReason }[];
};

/** « Entretiens » (`business/me/interviews`). */
export type InterviewMode = "IN_PERSON" | "PHONE" | "VIDEO";
export type InterviewStatus = "PENDING" | "CONFIRMED" | "DECLINED" | "RESCHEDULE_REQUESTED" | "CANCELLED";
export type InterviewAnswer = "CONFIRMED" | "DECLINED" | "RESCHEDULE_REQUESTED";

export type InterviewSlot = {
  /** One time; or `options`, 2 or 3 times for the candidate to choose from. */
  startsAt?: string;
  options?: string[];
  durationMinutes: number;
  mode: InterviewMode;
  /** The address, the video link, or the number to call. */
  location?: string;
  message?: string;
};

export type InterviewInput = InterviewSlot & {
  /** One of the three: an analysed CV, an application, or a careers-page candidate. */
  cvResumeId?: string;
  applicationId?: string;
  /** A careers-page candidate without a CV analysis: invited at the address they gave. */
  externalApplicationId?: string;
  /** For an analysed CV: where the invitation goes. */
  candidateEmail?: string;
};

export type Interview = {
  id: string;
  cvResumeId: string | null;
  applicationId: string | null;
  externalApplicationId?: string | null;
  offerId: string | null;
  jobTitle: string;
  candidateName: string;
  /** Null for an applicant: their e-mail is never shown here. */
  candidateEmail: string | null;
  startsAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  location: string | null;
  message: string | null;
  status: InterviewStatus;
  responseNote: string | null;
  respondedAt: string | null;
  /** « Terminer l'entretien »: over, whatever its time; notes and compte rendu stay. */
  endedAt?: string | null;
  createdAt: string;
  /** Times still to choose from (several offered); empty once the candidate chose. */
  options?: { id: string; startsAt: string }[];
  /** « Compte rendu »: notes taken or a report written. Absent from an older backend. */
  hasReport?: boolean;
};

/** The report the AI wrote from the team's notes, as the team edited it. */
export type InterviewReportBody = {
  resume: string;
  pointsForts: string[];
  pointsDeVigilance: string[];
  reponsesCles: { question: string; reponse: string }[];
  infosPratiques: { disponibilite: string; pretentions: string; mobilite: string };
  avisRecruteur: string;
  prochainesEtapes: string[];
};

/** An interview's « Compte rendu »: the notes, and the report once written. */
export type InterviewReport = {
  notes: string;
  report: InterviewReportBody | null;
  /** Written in the background right now: a notification follows. */
  writing?: boolean;
  /** Why the last writing failed, until the next one. */
  writingError?: string | null;
  /** After the call: when it writes itself (« Rédiger maintenant » runs it now). */
  scheduledFor?: string | null;
  generatedAt: string | null;
  sentAt: string | null;
  updatedAt: string | null;
};

/** What the candidate sees behind their private link. */
/** An interview's video call, inside the app on our own Jitsi, or the public Jitsi room without its secret. */
/** The interviewed candidate's ids, as on an `Interview`. */
export type VisioCandidate = {
  offerId: string | null;
  applicationId: string | null;
  externalApplicationId: string | null;
  cvResumeId: string | null;
  /** Null for a Rabotka applicant: their e-mail is never shown. */
  email: string | null;
};

export type VisioJoin = {
  jobTitle: string;
  /** The language the interview is held in, as the job tells; null or absent when it does not. */
  language?: "fr" | "en" | null;
  businessName: string;
  candidateName: string;
  startsAt: string;
  durationMinutes: number;
  displayName: string;
  host: boolean;
  /** Ended by the business (« Terminer l'entretien »): the page shows it over. */
  endedAt?: string | null;
  /** The host only: the « Compte rendu » beside the call. */
  interviewId?: string;
  /** The host only: who was interviewed, for what comes after the call. Absent from an older backend. */
  candidate?: VisioCandidate;
  businessLogoUrl?: string | null;
} & (
  /** Our own Jitsi (visio.hashcode.digital; localhost:8000 in development). */
  | { provider: "hosted"; domain: string; roomName: string; jwt: string }
  | { provider: "jitsi"; url: string }
  /** A guest's link before it opens (the day before): when, and no token yet. */
  | { provider: "waiting"; opensAt: string }
);

export type InterviewInvitation = {
  businessName: string;
  businessLogoUrl: string | null;
  jobTitle: string;
  candidateName: string;
  startsAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  location: string | null;
  message: string | null;
  status: InterviewStatus;
  responseNote: string | null;
  /** Times to choose from; empty for one time, or once chosen. */
  options?: { id: string; startsAt: string }[];
  past: boolean;
  /** The offer's language: the invitation page and the practice speak it. Absent from an older backend. */
  language?: "fr" | "en";
};

/** `POST business/me/offer-drafts`: an offer the AI wrote, for the form. */
export type OfferDraft = {
  title: string;
  description: string;
  categoryId: string | null;
  categoryName: string | null;
  employmentType: "MISSION" | "CDD" | "CDI" | "STAGE" | "CONSULTANT" | "INTERIM" | "APPRENTISSAGE" | "VOLONTARIAT" | null;
  /** The place the request names, as the pickers list it; no code: to choose. Absent from an older backend. */
  place?: { remote: boolean; city: string | null; countryCode: string | null } | null;
  quantity?: number | null;
  /** Where the request and the form differ: the request was followed. */
  changes?: { field: "place" | "employmentType" | "quantity"; from: string; to: string }[];
  /** What was left out on purpose (a discriminatory criterion asked for). */
  removed: string[];
  /** What candidates look for and the request did not say (never invented). Absent from an older backend. */
  toConfirm?: string[];
  /** The application deadline the request gives, for the form's date (time null: end of the day). Absent from an older backend. */
  closesAt?: { date: string; time: string | null } | null;
  /** Documents the request asks for besides the CV: each becomes a file to attach. Absent from an older backend. */
  documents?: string[];
  /** No presentation on the careers page yet: « Qui sommes-nous » stays one plain line. Absent from an older backend. */
  presentationMissing?: boolean;
  /** Drafts left this period. Null: unlimited. */
  remaining: number | null;
};

export type OfferDraftInput = {
  brief: string;
  title?: string;
  employmentType?: "MISSION" | "CDD" | "CDI" | "STAGE" | "CONSULTANT" | "INTERIM" | "APPRENTISSAGE" | "VOLONTARIAT";
  city?: string;
  isRemote?: boolean;
  quantity?: number;
};

/** What a pack brings: CVs to analyse, offers to publish, contacts, offers written by the AI. */
export type PackKind = "CV" | "OFFER" | "CONTACT" | "OFFER_DRAFT";

/** `GET business/me/packs`: the packs on sale, and what is left of those bought (soonest to expire first). */
export type BusinessPacks = {
  onSale: { kind: PackKind; quantity: number; priceFcfa: number }[];
  credits: { id: string; kind: PackKind; quantity: number; left: number; boughtAt: string; expiresAt: string }[];
};
