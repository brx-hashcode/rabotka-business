"use client";

import { useLocale, useTranslations } from "next-intl";
import { useController, useWatch, type Control } from "react-hook-form";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Switch } from "#/components/ui/switch";
import { INTL_LOCALE, type Locale } from "#/i18n/config";
import { PLACEHOLDERS } from "#/lib/api/message-templates-controller";
import type { OfferFormValues } from "./offer-form";
import { RefusalMessageField } from "./refusal-message";

/** The server's bounds: never sooner, so the team has time to step in. */
export const AUTO_REFUSE_DEFAULT_DAYS = 5;
export const AUTO_REFUSE_MESSAGE_MAX = 500;
const DAY_CHOICES = [3, 5, 7, 10, 14, 21, 30];

/**
 * « Refus automatique »: a candidate who fails an éliminatoire question is
 * refused after the chosen delay, unless anyone in the team took them up
 * meanwhile. Off by default; shown only once a question is éliminatoire.
 */
export function AutoRefuseField({ control }: Readonly<{ control: Control<OfferFormValues> }>) {
  const t = useTranslations("offers.form.autoRefuse");
  const locale = useLocale() as Locale;
  const on = useController({ control, name: "autoRefuse" });
  const days = useController({ control, name: "autoRefuseDays" });
  const message = useController({ control, name: "autoRefuseMessage" });
  const picked = useWatch({ control, name: "autoRefuseDays" });
  // A delay set some other way (3 to 60) stays listed.
  const choices = DAY_CHOICES.includes(picked) ? DAY_CHOICES : [...DAY_CHOICES, picked].sort((a, b) => a - b);
  const n = (v: number) => v.toLocaleString(INTL_LOCALE[locale]);

  return (
    <div className="space-y-4 rounded-2xl bg-page p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-sm">{t("label")}</span>
          <span className="block text-muted-foreground text-xs">{t("hint")}</span>
        </span>
        <Switch checked={on.field.value} onCheckedChange={on.field.onChange} />
      </label>

      {on.field.value && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="font-medium text-sm">{t("delay")}</p>
            <Select value={String(days.field.value)} onValueChange={(v) => days.field.onChange(Number(v))}>
              <SelectTrigger
                aria-label={t("delay")}
                className="h-11 w-full rounded-xl border-0 bg-card px-4 text-sm shadow-none sm:w-72 dark:bg-card dark:hover:bg-card"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={8}>
                {choices.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {t("days", { count: d, n: n(d) })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-sm">{t("message")}</p>
            <RefusalMessageField value={message.field.value} onChange={message.field.onChange} surface="card" />
            <p className="flex flex-wrap gap-x-1.5 text-muted-foreground text-xs">
              <span>{t("usual")}</span>
              <span>{t("replaced")}</span>
              {PLACEHOLDERS.map((p) => (
                <code key={p.token} className="font-medium text-foreground">
                  {p.token}
                </code>
              ))}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
