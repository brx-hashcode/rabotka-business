import { BusinessBaseController } from "./base-controller";
import type { MemberRole } from "./team-controller";

/** A Rabotka application, or one from the careers page. */
export type ApplicationKind = "rabotka" | "external";
export type Verdict = "YES" | "MAYBE" | "NO";
export type Author = { id: string; name: string; role: MemberRole };

export type CandidateNote = { id: string; body: string; createdAt: string; edited: boolean; author: Author; mine: boolean };
export type Opinions = {
  mine: Verdict | null;
  all: { member: Author; verdict: Verdict; at: string }[];
  summary: Record<Verdict, number>;
};
export type TimelineEvent = {
  at: string;
  kind:
    | "APPLIED"
    | "IMPORTED"
    | "ANALYSED"
    | "VIEWED"
    | "SHORTLISTED"
    | "RETAINED"
    | "REFUSED"
    | "WITHDRAWN"
    | "INTERVIEW"
    | "REPORT"
    | "NOTE"
    | "OPINION";
  member?: Author | null;
  /** ANALYSED: the CV's score for the offer. */
  score?: number | null;
  verdict?: Verdict;
  interview?: { startsAt: string; status: string };
  /** WITHDRAWN: who ended it. Absent from an older backend. */
  cancelledBy?: "WORKER" | "EMPLOYER" | "SYSTEM" | null;
  /** REFUSED: by the offer's « Refus automatique ». Absent from an older backend. */
  automatic?: boolean;
};
export type OfferOpinions = Record<ApplicationKind, Record<string, Record<Verdict, number>>>;

/** « Grille d'entretien »: what the team rates every candidate of an offer on. */
export type Criterion = { id: string; label: string };
export type CriterionRating = { criterionId: string; rating: number; comment: string | null };
/** A candidate's scorecard as you see it: the team's only once you rated every criterion. */
export type Scorecard = {
  offerId: string;
  criteria: Criterion[];
  mine: CriterionRating[];
  /** Members who rated at least one criterion, you included. */
  raters: number;
  complete: boolean;
  team: {
    average: number | null;
    criteria: { criterionId: string; average: number | null; count: number }[];
    members: { member: Author; ratings: CriterionRating[]; at: string }[];
  } | null;
};

const base = (kind: ApplicationKind, id: string) => `/business/me/applications/${kind}/${encodeURIComponent(id)}`;

/** The team's private side of a candidate (never shown to the candidate). */
class CandidateNotesController extends BusinessBaseController {
  notes(kind: ApplicationKind, id: string): Promise<CandidateNote[]> {
    return this.get(`${base(kind, id)}/notes`);
  }
  addNote(kind: ApplicationKind, id: string, body: string): Promise<CandidateNote[]> {
    return this.post(`${base(kind, id)}/notes`, { body });
  }
  editNote(kind: ApplicationKind, id: string, noteId: string, body: string): Promise<CandidateNote[]> {
    return this.patch(`${base(kind, id)}/notes/${encodeURIComponent(noteId)}`, { body });
  }
  deleteNote(kind: ApplicationKind, id: string, noteId: string): Promise<CandidateNote[]> {
    return this.delete(`${base(kind, id)}/notes/${encodeURIComponent(noteId)}`);
  }
  opinions(kind: ApplicationKind, id: string): Promise<Opinions> {
    return this.get(`${base(kind, id)}/opinion`);
  }
  setOpinion(kind: ApplicationKind, id: string, verdict: Verdict): Promise<Opinions> {
    return this.put(`${base(kind, id)}/opinion`, { verdict });
  }
  clearOpinion(kind: ApplicationKind, id: string): Promise<Opinions> {
    return this.delete(`${base(kind, id)}/opinion`);
  }
  timeline(kind: ApplicationKind, id: string): Promise<TimelineEvent[]> {
    return this.get(`${base(kind, id)}/timeline`);
  }
  offerOpinions(offerId: string): Promise<OfferOpinions> {
    return this.get(`/business/me/offers/${encodeURIComponent(offerId)}/opinions`);
  }
  scorecard(kind: ApplicationKind, id: string): Promise<Scorecard> {
    return this.get(`${base(kind, id)}/scorecard`);
  }
  /** Each given criterion set to 1–5, or taken back with `rating: null`. */
  rate(
    kind: ApplicationKind,
    id: string,
    ratings: { criterionId: string; rating: number | null; comment?: string | null }[],
  ): Promise<Scorecard> {
    return this.put(`${base(kind, id)}/scorecard`, { ratings });
  }
  criteria(offerId: string): Promise<Criterion[]> {
    return this.get(`/business/me/offers/${encodeURIComponent(offerId)}/criteria`);
  }
  /** The grid as it should now be: kept criteria keep their id. */
  setCriteria(offerId: string, criteria: { id?: string; label: string }[]): Promise<Criterion[]> {
    return this.put(`/business/me/offers/${encodeURIComponent(offerId)}/criteria`, { criteria });
  }
}

const c = new CandidateNotesController();
export const getNotes = c.notes.bind(c);
export const addNote = c.addNote.bind(c);
export const editNote = c.editNote.bind(c);
export const deleteNote = c.deleteNote.bind(c);
export const getOpinions = c.opinions.bind(c);
export const setOpinion = c.setOpinion.bind(c);
export const clearOpinion = c.clearOpinion.bind(c);
export const getTimeline = c.timeline.bind(c);
export const getOfferOpinions = c.offerOpinions.bind(c);
export const getScorecard = c.scorecard.bind(c);
export const rateCandidate = c.rate.bind(c);
export const getCriteria = c.criteria.bind(c);
export const setCriteria = c.setCriteria.bind(c);

export const candidateKey = (kind: ApplicationKind, id: string) => ["candidate-team", kind, id] as const;
export const offerOpinionsKey = (offerId: string) => ["offer-opinions", offerId] as const;
