/**
 * The mail services the connect dialog recognises from an address alone, to
 * explain before anything is sent: which ones need an application password
 * (and where to make one), and which cannot be connected at all. The server
 * decides for itself (rabotka-backend mailbox/imap-servers.ts); this only
 * mirrors its list of personal addresses, for the guide.
 */
export type MailService = "gmail" | "yahoo" | "icloud" | "zoho" | "aol";
export type UnsupportedService = "microsoft" | "proton";

export type ServiceGuide = {
  service: MailService;
  label: string;
  /** Refuses the account's usual password over IMAP. */
  appPassword: boolean;
  /** Where the application password is made. */
  url: string;
};

const GUIDES: Record<MailService, ServiceGuide> = {
  gmail: { service: "gmail", label: "Gmail", appPassword: true, url: "https://myaccount.google.com/apppasswords" },
  yahoo: { service: "yahoo", label: "Yahoo Mail", appPassword: true, url: "https://login.yahoo.com/myaccount/security/app-password" },
  icloud: { service: "icloud", label: "iCloud", appPassword: true, url: "https://account.apple.com/account/manage" },
  aol: { service: "aol", label: "AOL Mail", appPassword: true, url: "https://login.aol.com/account/security" },
  // Only with two-step verification on; the usual password works otherwise.
  zoho: { service: "zoho", label: "Zoho Mail", appPassword: false, url: "https://accounts.zoho.com/home#security/app_password" },
};

export function domainOf(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? domain : null;
}

/** What an address says about its service, before any lookup. */
export function serviceOf(email: string): ServiceGuide | UnsupportedService | null {
  const domain = domainOf(email);
  if (!domain) return null;
  if (domain === "gmail.com" || domain === "googlemail.com") return GUIDES.gmail;
  if (/^(yahoo|ymail|rocketmail)\.[a-z.]+$/.test(domain)) return GUIDES.yahoo;
  if (["icloud.com", "me.com", "mac.com"].includes(domain)) return GUIDES.icloud;
  if (domain === "aol.com" || domain === "aol.fr") return GUIDES.aol;
  if (/^zoho(mail)?\.(com|eu|in|com\.au|jp)$/.test(domain)) return GUIDES.zoho;
  if (/^(outlook|hotmail|live|msn|windowslive|passport)\.[a-z.]+$/.test(domain)) return "microsoft";
  if (/^(proton\.me|protonmail\.(com|ch)|pm\.me)$/.test(domain)) return "proton";
  return null;
}

/** The service a connected mailbox is on, for its logo and name; the server's host otherwise. */
export function mailboxService(box: { email: string; server: string | null }): MailService | null {
  const s = serviceOf(box.email);
  if (s && typeof s !== "string") return s.service;
  if (box.server === "imap.gmail.com") return "gmail";
  return null;
}

export function serviceLabel(box: { email: string; server: string | null }): string | null {
  const s = mailboxService(box);
  return s ? GUIDES[s].label : null;
}

/** The server's refusals the dialog explains in its own words. */
export const CONNECT_ERROR_CODES = [
  "MAILBOX_AUTH",
  "MAILBOX_APP_PASSWORD",
  "MAILBOX_MICROSOFT",
  "MAILBOX_PROTON",
  "MAILBOX_SERVER_NOT_FOUND",
  "MAILBOX_UNREACHABLE",
  "MAILBOX_INSECURE",
  "MAILBOX_IMAP_DISABLED",
  "MAILBOX_TOO_MANY_ATTEMPTS",
  "MAILBOX_LIMIT",
  "MAILBOX_NOT_INCLUDED",
  "MAILBOX_TAKEN",
] as const;
export type ConnectErrorCode = (typeof CONNECT_ERROR_CODES)[number];

export function connectErrorCode(err: unknown): ConnectErrorCode | null {
  const code = (err as { body?: { code?: unknown } } | null)?.body?.code;
  return typeof code === "string" && (CONNECT_ERROR_CODES as readonly string[]).includes(code) ? (code as ConnectErrorCode) : null;
}

/**
 * Who hosts a company's mail, picked when the address alone does not say:
 * people rarely know their IMAP server, but usually know this. The server
 * holds each host's addresses (rabotka-backend imap-servers.ts `MAIL_HOSTS`).
 * Brand names, not translated.
 */
export const MAIL_HOSTS = [
  { value: "google", label: "Google Workspace" },
  { value: "microsoft", label: "Microsoft 365" },
  { value: "zoho", label: "Zoho Mail" },
  { value: "ovh", label: "OVHcloud" },
  { value: "hostinger", label: "Hostinger" },
  { value: "namecheap", label: "Namecheap" },
  { value: "godaddy", label: "GoDaddy" },
  { value: "ionos", label: "IONOS" },
  { value: "cpanel", label: "cPanel / Plesk" },
] as const;
export type MailHost = (typeof MAIL_HOSTS)[number]["value"];

/** What a picked host means for the password, like `serviceOf` for an address. */
export function hostGuide(host: MailHost): ServiceGuide | UnsupportedService | null {
  if (host === "google") return { ...GUIDES.gmail, label: "Google Workspace" };
  if (host === "zoho") return GUIDES.zoho;
  if (host === "microsoft") return "microsoft";
  return null;
}
