import { appConfig } from "#/config";
import { refreshSession, SessionError } from "#/lib/auth/session-client";
import { BusinessBaseController } from "./base-controller";

/**
 * A « Réponse vocale »'s transcript. PENDING: written within a few minutes;
 * DONE with an empty text: nothing was said; NONE: not a recording, or deleted.
 */
export type AnswerTranscript = { id: string; status: "PENDING" | "DONE" | "FAILED" | "NONE"; text: string | null };

/** `business/me/answer-files`: the files and recordings candidates answered with. */
class AnswerFilesController extends BusinessBaseController {
  transcript(id: string): Promise<AnswerTranscript> {
    return this.get(`/business/me/answer-files/${encodeURIComponent(id)}/transcript`);
  }
}

const controller = new AnswerFilesController();

export const getAnswerTranscript = controller.transcript.bind(controller);
export const answerTranscriptKey = (id: string) => ["business", "me", "answer-files", id, "transcript"] as const;

/** Opens one in the browser (same-origin: the session cookie goes with it). */
export const answerFileUrl = (id: string) => `${appConfig.apiUrl}/business/me/answer-files/${encodeURIComponent(id)}`;

/**
 * The whole recording, to play from memory: the API does not answer range
 * requests, which Safari needs to play from a URL.
 */
export async function fetchAnswerFile(id: string): Promise<Blob> {
  const send = () => fetch(answerFileUrl(id), { credentials: "same-origin" });
  let res = await send();
  if (res.status === 401 && (await refreshSession())) res = await send();
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new SessionError(typeof data.message === "string" ? data.message : "", res.status, data);
  }
  return res.blob();
}
