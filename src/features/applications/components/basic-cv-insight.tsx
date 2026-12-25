import { useLocale, useTranslations } from "next-intl";

import { Points } from "#/features/cv-screening/components/cv-bits";
import { ScoreDetails } from "#/features/cv-screening/components/score-details";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import type { BasicCv } from "#/lib/api/careers-controller";

/**
 * Why a CV read without AI got its score: which of the offer's skills its text
 * names, which it does not, and each mark. Says it is only a search for words,
 * so nobody is turned down on it alone.
 */
export function BasicCvInsight({ cv }: Readonly<{ cv: BasicCv }>) {
  const t = useTranslations("offers.candidate.basicCv");
  const locale = useLocale() as Locale;
  const name = (s: { fr: string; en: string }) => (locale === "en" ? s.en : s.fr);
  const years = (months: number) => (months / 12).toLocaleString(INTL_LOCALE[locale], { maximumFractionDigits: 1 });
  const skills = cv.found.length + cv.missing.length > 0;
  return (
    <div className="space-y-4 rounded-2xl bg-card p-4">
      <p className="text-muted-foreground text-xs">{t("note")}</p>
      <div className="grid gap-5 md:grid-cols-[1fr_1fr_14rem]">
        {skills && (
          <>
            <Points title={t("found")} items={cv.found.map(name)} tone="good" />
            <Points title={t("missing")} items={cv.missing.map(name)} tone="gap" />
          </>
        )}
        <ScoreDetails
          bars={cv.marks.map((m) => ({
            key: m.key,
            label: t(`mark.${m.key}`),
            value: m.mark,
            ...(m.key === "experience" && cv.experience
              ? { detail: t("years", { found: years(cv.experience.found), asked: years(cv.experience.asked) }) }
              : {}),
          }))}
          className="bg-page"
        />
      </div>
    </div>
  );
}
