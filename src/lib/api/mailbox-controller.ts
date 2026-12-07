import { appConfig } from "#/config";
import { BusinessBaseController } from "./base-controller";

/** `gmail`: a connection from before IMAP, only ever shown as to reconnect. */
export type MailProviderSlug = "imap" | "gmail";

export type Mailbox = {
  id: string;
  provider: MailProviderSlug;
  email: string;
  /** The IMAP server it is read on. */
  server: string | null;
  connectedAt: string;
  /** The server refused the password: it must be connected again. */
  expired: boolean;
  /** Connected by the signed-in person: only they share it or not. */
  mine: boolean;
  /** Shared with the team: the holder, the Administrateurs and the Recruteurs read it. */
  shared: boolean;
  /** Its own, or shared with the team (not to an Évaluateur). */
  canRead: boolean;
  /** Who connected it, when it is someone else. */
  connectedBy: string | null;
  /** Its own, or the account holder / an Administrateur managing the team. */
  canDisconnect: boolean;
};

export type Mailboxes = {
  /** Whether a mailbox can be connected (configured on the server). */
  available: boolean;
  /**
   * Mailboxes the plan lets the team connect, all together (a Gmail one from
   * before does not count). Null: unlimited; 0: not in the plan.
   */
  limit: number | null;
  mailboxes: Mailbox[];
};

/** What the business types to connect a mailbox. */
export type ConnectMailbox = {
  email: string;
  password: string;
  /** Who hosts the mail, picked in the dialog (Google, Zoho, OVH…). */
  provider?: string;
  /** « Autre serveur ». */
  host?: string;
  port?: 993 | 143;
  /** Shared with the team; left out, a new mailbox is private and a reconnected one stays as it was. */
  shared?: boolean;
};

export type CvMailAttachment = { id: string; name: string; size: number; mime: string };

/** A mail with at least one CV attached; the sender by name only. */
export type CvMail = {
  id: string;
  fromName: string;
  subject: string;
  date: string;
  attachments: CvMailAttachment[];
};

/** One CV ticked in a mail, sent with the analysis. */
export type MailAttachmentRef = { mailboxId: string; messageId: string; attachmentId: string };

/** The mailboxes « Analyse de CV » picks CVs from (IMAP). */
class MailboxController extends BusinessBaseController {
  list(): Promise<Mailboxes> {
    return this.get("/business/me/mailboxes");
  }

  /** Checks the password by logging in once, then keeps it sealed. */
  connect(input: ConnectMailbox): Promise<{ id: string; email: string; server: string }> {
    return this.post("/business/me/mailboxes", input);
  }

  mails(id: string, params: { q?: string; page?: string } = {}): Promise<{ mails: CvMail[]; next: string | null }> {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    return this.get(`/business/me/mailboxes/${encodeURIComponent(id)}/mails${qs.size ? `?${qs}` : ""}`);
  }

  /** Shares it with the team, or keeps it private: its person only. */
  share(id: string, shared: boolean): Promise<{ id: string; shared: boolean }> {
    return this.patch(`/business/me/mailboxes/${encodeURIComponent(id)}`, { shared });
  }

  disconnect(id: string): Promise<unknown> {
    return this.delete(`/business/me/mailboxes/${encodeURIComponent(id)}`);
  }
}

const controller = new MailboxController();

export const mailboxesKey = ["business", "me", "mailboxes"] as const;
export const listMailboxes = controller.list.bind(controller);
export const connectMailbox = controller.connect.bind(controller);
export const listMailCvs = controller.mails.bind(controller);
export const disconnectMailbox = controller.disconnect.bind(controller);
export const shareMailbox = controller.share.bind(controller);

/** One attachment, served inline for a preview (PDF or photo). */
export function mailAttachmentUrl(ref: MailAttachmentRef): string {
  const { mailboxId, messageId, attachmentId } = ref;
  return `${appConfig.apiUrl}/business/me/mailboxes/${encodeURIComponent(mailboxId)}/mails/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`;
}
