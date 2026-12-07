import type { CandidateStatus, CandidateStatusView } from "#/lib/api/careers-controller";

/** How far along the three steps (reçue, en cours d'examen, réponse) it is: 0, 1 or 2. */
export function statusStep(status: CandidateStatus): 0 | 1 | 2 {
  if (status === "RECEIVED") return 0;
  if (status === "REVIEWING") return 1;
  return 2;
}

/** A good outcome, a closed one, or still open: the colour it reads in. */
export function statusTone(status: CandidateStatus): "open" | "good" | "ended" {
  if (status === "RETAINED") return "good";
  if (status === "RECEIVED" || status === "REVIEWING") return "open";
  return "ended";
}

/** Interviews still to come first, then the past ones, most recent first. */
export function sortInterviews(
  interviews: CandidateStatusView["interviews"],
  now = Date.now(),
): (CandidateStatusView["interviews"][number] & { past: boolean })[] {
  const marked = interviews.map((i) => ({ ...i, past: new Date(i.startsAt).getTime() + i.durationMinutes * 60_000 < now }));
  const upcoming = marked.filter((i) => !i.past).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = marked.filter((i) => i.past).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return [...upcoming, ...past];
}
