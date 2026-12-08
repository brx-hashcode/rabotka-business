import { BusinessBaseController } from "./base-controller";
import type { OfferStatus } from "./offer-controller";

/** « Les offres des recruteurs doivent être validées »: off until an Administrateur turns it on. */
export type OfferApprovalSettings = { offersNeedApproval: boolean };

/**
 * An offer's approval and its « Responsable du recrutement ». `pending`: it
 * waits (hidden from candidates) — for an Administrateur while `refusedAt` is
 * null, for its Recruteur once sent back (`refusalReason`).
 */
export type OfferApproval = {
  id: string;
  status: OfferStatus;
  pending: boolean;
  approvedAt: string | null;
  refusedAt: string | null;
  refusalReason: string | null;
  /** The member who wrote it; null: the account holder, or before this was kept. */
  createdBy: { id: string; name: string } | null;
  /** Gets this offer's e-mails with the Administrateurs; null: the whole team does. */
  hiringManager: { id: string; name: string } | null;
};

/** `business/me/offer-approval` and `business/me/job-offers/:id/{approval,approve,refuse,submit,manager}`. */
class OfferApprovalController extends BusinessBaseController {
  settings(): Promise<OfferApprovalSettings> {
    return this.get("/business/me/offer-approval");
  }

  /** Administrateurs only. */
  setSettings(body: OfferApprovalSettings): Promise<OfferApprovalSettings> {
    return this.put("/business/me/offer-approval", body);
  }

  view(offerId: string): Promise<OfferApproval> {
    return this.get(`/business/me/job-offers/${encodeURIComponent(offerId)}/approval`);
  }

  /** « Valider l'offre »: online now (Administrateurs). */
  approve(offerId: string): Promise<OfferApproval> {
    return this.post(`/business/me/job-offers/${encodeURIComponent(offerId)}/approve`);
  }

  /** « Renvoyer au recruteur »: stays hidden, with the reason (Administrateurs). */
  refuse(offerId: string, reason?: string): Promise<OfferApproval> {
    return this.post(`/business/me/job-offers/${encodeURIComponent(offerId)}/refuse`, reason ? { reason } : {});
  }

  /** « Renvoyer pour validation », after it was sent back. */
  submit(offerId: string): Promise<OfferApproval> {
    return this.post(`/business/me/job-offers/${encodeURIComponent(offerId)}/submit`);
  }

  /** « Responsable du recrutement »: an active member, or null for none. */
  setManager(offerId: string, memberId: string | null): Promise<OfferApproval> {
    return this.put(`/business/me/job-offers/${encodeURIComponent(offerId)}/manager`, { memberId });
  }
}

const controller = new OfferApprovalController();

export const offerApprovalSettingsKey = ["business", "me", "offer-approval"] as const;
export const offerApprovalKey = (offerId: string) => ["offers", offerId, "approval"] as const;

export const getOfferApprovalSettings = controller.settings.bind(controller);
export const setOfferApprovalSettings = controller.setSettings.bind(controller);
export const getOfferApproval = controller.view.bind(controller);
export const approveOffer = controller.approve.bind(controller);
export const refuseOffer = controller.refuse.bind(controller);
export const submitOffer = controller.submit.bind(controller);
export const setOfferManager = controller.setManager.bind(controller);
