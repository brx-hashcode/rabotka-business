import { appConfig } from "#/config";
import { BusinessBaseController } from "./base-controller";

/** A WhatsApp Business number the team linked to import the CVs it receives. */
export type WhatsappNumber = {
  id: string;
  /** As WhatsApp shows it, e.g. « +242 06 123 45 67 ». */
  displayPhone: string;
  /** The business name WhatsApp shows for it. */
  verifiedName: string | null;
  connectedAt: string;
  /** WhatsApp no longer gives access (token refused, or Rabotka removed in the app): connect it again. */
  expired: boolean;
  /** Connected by the signed-in person: only they share it or not. */
  mine: boolean;
  /** Shared with the team: the holder, the Administrateurs and the Recruteurs see its CVs. */
  shared: boolean;
  /** Its own, or shared with the team (not to an Évaluateur). */
  canRead: boolean;
  /** Who connected it, when it is someone else. */
  connectedBy: string | null;
  /** Its own, or the account holder / an Administrateur managing the team. */
  canDisconnect: boolean;
};

export type WhatsappNumbers = {
  /** Whether a number can be connected (configured on the server). */
  available: boolean;
  /** Numbers the plan lets the team connect, all together. Null: unlimited; 0: not in the plan. */
  limit: number | null;
  /** Meta's app and Embedded Signup configuration, public values to open the signup. */
  appId: string | null;
  configId: string | null;
  numbers: WhatsappNumber[];
};

/** A file (PDF, Word or photo) a number received. */
export type WhatsappCvFile = {
  id: string;
  kind: "document" | "image";
  name: string;
  mime: string | null;
  caption: string | null;
  /** The sender's WhatsApp name; never their number. */
  fromName: string | null;
  receivedAt: string;
  /** Already put into an analysis or an offer. */
  imported: boolean;
};

/** What Embedded Signup hands the page, sent to connect the number. */
export type ConnectWhatsappNumber = {
  code: string;
  wabaId: string;
  phoneNumberId: string;
  /** Shared with the team; left out, a new number is private and a reconnected one stays as it was. */
  shared?: boolean;
};

/** One CV ticked in a number's list, sent with the analysis. */
export type WhatsappFileRef = { fileId: string };

/** The WhatsApp numbers « Analyse de CV » picks CVs from (Meta coexistence). */
class WhatsappNumbersController extends BusinessBaseController {
  list(): Promise<WhatsappNumbers> {
    return this.get("/business/me/whatsapp-numbers");
  }

  connect(input: ConnectWhatsappNumber): Promise<{ id: string; displayPhone: string; verifiedName: string | null }> {
    return this.post("/business/me/whatsapp-numbers", input);
  }

  files(id: string, page?: string): Promise<{ files: WhatsappCvFile[]; next: string | null }> {
    const qs = page ? `?page=${encodeURIComponent(page)}` : "";
    return this.get(`/business/me/whatsapp-numbers/${encodeURIComponent(id)}/files${qs}`);
  }

  /** Shares its CVs with the team, or keeps them private: its person only. */
  share(id: string, shared: boolean): Promise<{ id: string; shared: boolean }> {
    return this.patch(`/business/me/whatsapp-numbers/${encodeURIComponent(id)}`, { shared });
  }

  disconnect(id: string): Promise<unknown> {
    return this.delete(`/business/me/whatsapp-numbers/${encodeURIComponent(id)}`);
  }
}

const controller = new WhatsappNumbersController();

export const whatsappNumbersKey = ["business", "me", "whatsapp-numbers"] as const;
export const listWhatsappNumbers = controller.list.bind(controller);
export const connectWhatsappNumber = controller.connect.bind(controller);
export const listWhatsappFiles = controller.files.bind(controller);
export const shareWhatsappNumber = controller.share.bind(controller);
export const disconnectWhatsappNumber = controller.disconnect.bind(controller);

/** One file, served inline for a preview (PDF, Word or photo), fetched from WhatsApp. */
export function whatsappFileUrl(numberId: string, fileId: string): string {
  return `${appConfig.apiUrl}/business/me/whatsapp-numbers/${encodeURIComponent(numberId)}/files/${encodeURIComponent(fileId)}`;
}
