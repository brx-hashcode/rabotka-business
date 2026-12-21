/**
 * The application form as typed so far, kept in this tab per offer. On a
 * phone, going to the Files or WhatsApp app to find the CV can unload the
 * page; coming back used to show an empty form. Only typed text is kept:
 * files (the CV, a photo, a recording) cannot be, and are picked again.
 * Cleared once the application is sent.
 */

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ApplyDraft = {
  details: { firstName: string; lastName: string; email: string; phone: string };
  /** The phone number's country, when the candidate picked one. */
  country: string | null;
  /** Typed answers only, by question id: never a file answer's name. */
  answers: Record<string, string>;
  consent: boolean;
  keep: boolean;
};

const key = (slug: string, reference: string) => `careers-draft:${slug}:${reference}`;

const text = (v: unknown, max = 3000) => (typeof v === "string" ? v.slice(0, max) : "");

/** The draft for this offer, or null when there is none (or it is unreadable). */
export function readDraft(store: Store | null, slug: string, reference: string): ApplyDraft | null {
  try {
    const raw = store?.getItem(key(slug, reference));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<ApplyDraft> | null;
    if (!d || typeof d !== "object") return null;
    const details = (d.details ?? {}) as Partial<ApplyDraft["details"]>;
    const answers: Record<string, string> = {};
    if (d.answers && typeof d.answers === "object") {
      for (const [id, value] of Object.entries(d.answers)) if (typeof value === "string") answers[id] = text(value);
    }
    return {
      details: {
        firstName: text(details.firstName, 200),
        lastName: text(details.lastName, 200),
        email: text(details.email, 200),
        phone: text(details.phone, 40),
      },
      country: typeof d.country === "string" && /^[A-Z]{2}$/.test(d.country) ? d.country : null,
      answers,
      consent: d.consent === true,
      keep: d.keep === true,
    };
  } catch {
    return null;
  }
}

/** Whether a draft holds anything worth keeping. */
export function isEmptyDraft(d: ApplyDraft): boolean {
  return (
    !Object.values(d.details).some((v) => v.trim()) &&
    !Object.values(d.answers).some((v) => v.trim()) &&
    !d.consent &&
    !d.keep
  );
}

export function writeDraft(store: Store | null, slug: string, reference: string, draft: ApplyDraft): void {
  try {
    if (isEmptyDraft(draft)) store?.removeItem(key(slug, reference));
    else store?.setItem(key(slug, reference), JSON.stringify(draft));
  } catch {
    // Full or refused: the form simply is not kept.
  }
}

export function clearDraft(store: Store | null, slug: string, reference: string): void {
  try {
    store?.removeItem(key(slug, reference));
  } catch {
    // Nothing to clear.
  }
}
