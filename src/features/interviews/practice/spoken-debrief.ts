import type { Translator } from "#/i18n/translator";
import type { PracticeDebrief } from "#/lib/api/interview-practice-controller";

const TIPS = ["spokenTip1", "spokenTip2", "spokenTip3"] as const;

/**
 * What the browser's voice says when the debrief has no recording: the
 * coach's spoken version, or (an older debrief) the mark and the tips —
 * word for word what the backend records (practice-prompts.ts spokenDebrief).
 */
export function spokenDebriefText(debrief: PracticeDebrief, t: Translator<"interviewPractice.debrief">): string {
  const spoken = debrief.spoken?.trim();
  if (spoken) return spoken;
  return [
    t("spokenScore", { score: debrief.score }),
    ...debrief.tips.map((tip, i) => t(TIPS[Math.min(i, TIPS.length - 1)], { tip })),
  ].join(" ");
}
