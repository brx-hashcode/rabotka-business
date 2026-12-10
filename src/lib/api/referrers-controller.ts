import { BusinessBaseController } from "./base-controller";

/** Someone who shares the offers with their own link (« Liens de cooptation »). */
export type Referrer = {
  id: string;
  name: string;
  /** The `?source=` their links carry (`ref-<code>`). */
  source: string;
  /** Candidates their links brought, and those retained. */
  candidates: number;
  hired: number;
  createdAt: string;
  /** Set once « Retirer » took them off the list. */
  removedAt: string | null;
};

/** `business/me/referrers`: employees with no account, added by name. */
class ReferrersController extends BusinessBaseController {
  list(): Promise<Referrer[]> {
    return this.get("/business/me/referrers");
  }

  create(name: string): Promise<Referrer> {
    return this.post("/business/me/referrers", { name });
  }

  /** Returns them as renamed. */
  rename(id: string, name: string): Promise<Referrer> {
    return this.patch(`/business/me/referrers/${encodeURIComponent(id)}`, { name });
  }

  /** « Retirer »: their links stop naming them; the candidates they brought keep it. */
  remove(id: string): Promise<Referrer> {
    return this.delete(`/business/me/referrers/${encodeURIComponent(id)}`);
  }
}

const controller = new ReferrersController();

export const referrersKey = ["business", "me", "referrers"] as const;

export const listReferrers = controller.list.bind(controller);
export const createReferrer = controller.create.bind(controller);
export const renameReferrer = controller.rename.bind(controller);
export const removeReferrer = controller.remove.bind(controller);
