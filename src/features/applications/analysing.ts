import type { ExternalApplication } from "#/lib/api/careers-controller";

/**
 * A careers CV being read: its analysis under way, or queued (at import, on
 * applying) before any analysis shows. Its score is on its way: nothing to
 * press, and the list keeps polling.
 */
export function isAnalysing(a: Pick<ExternalApplication, "analysis" | "analysisQueued">): boolean {
  return a.analysis?.status === "QUEUED" || !!a.analysisQueued;
}

/** A score is on its way, with or without AI: the list keeps polling. */
export function isScoring(a: Pick<ExternalApplication, "analysis" | "analysisQueued" | "basicCvPending">): boolean {
  return isAnalysing(a) || !!a.basicCvPending;
}
