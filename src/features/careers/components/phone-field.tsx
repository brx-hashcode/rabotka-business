"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { Select, SelectContent, SelectItem, SelectTrigger } from "#/components/ui/select";
import { getBusinessCatalog } from "#/lib/api/signup-controller";
import { cn } from "#/lib/utils";

import { APPLY_COUNTRIES, applicantPhone, callingCode, countryOfTyped, exampleNumber, flagOf } from "../applicant-phone";

/**
 * « Téléphone » on the apply form: the country (only those Rabotka Business is
 * open in, read from the catalog), then the number as people write it there.
 * Checked by the country's own numbering rules; a pasted `+243 …` picks its
 * country. The parent sends `applicantPhone(...)`, the number in E.164.
 */
export function PhoneField({
  country,
  onCountryChange,
  value,
  onChange,
  offered,
  showErrors = false,
  optional = false,
}: Readonly<{
  country: string;
  onCountryChange: (code: string) => void;
  value: string;
  onChange: (typed: string) => void;
  offered: readonly string[];
  /** After « Envoyer »: an empty number is an error too (unless `optional`). */
  showErrors?: boolean;
  /** An e-mail can stand in for it: empty is fine, a wrong number is not. */
  optional?: boolean;
}>) {
  const t = useTranslations("careers.apply");
  const locale = useLocale();
  const [touched, setTouched] = useState(false);
  const names = useMemo(() => new Intl.DisplayNames([locale], { type: "region" }), [locale]);
  const sorted = useMemo(() => [...offered].sort((a, b) => (names.of(a) ?? a).localeCompare(names.of(b) ?? b, locale)), [offered, names, locale]);
  const example = exampleNumber(country);
  const invalid = (touched || showErrors) && value.trim() !== "" && !applicantPhone(country, value, offered);
  const empty = showErrors && !optional && value.trim() === "";

  return (
    <div className="space-y-1.5" data-invalid={invalid || empty || undefined}>
      <label htmlFor="apply-phone" className="font-medium text-sm">
        {t("phone")}
      </label>
      <div className={cn("flex h-12 items-center rounded-xl bg-page focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring/60", (invalid || empty) && "ring-2 ring-destructive/60 ring-inset")}>
        <Select value={country} onValueChange={onCountryChange}>
          <SelectTrigger
            aria-label={t("phoneCountry")}
            className="h-full w-auto shrink-0 gap-1.5 rounded-l-xl rounded-r-none border-0 bg-transparent pr-2 pl-3.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
          >
            <span className="flex items-center gap-1.5 text-[15px]">
              <span aria-hidden className="text-lg leading-none">
                {flagOf(country)}
              </span>
              <span className="tabular-nums">+{callingCode(country)}</span>
            </span>
          </SelectTrigger>
          {/* Under the field, from its left edge: the default (aligned on the
              chosen item) needs a SelectValue, which this compact trigger has not. */}
          <SelectContent position="popper" align="start" sideOffset={6} className="max-h-80 min-w-64">
            {sorted.map((code) => (
              <SelectItem key={code} value={code}>
                <span aria-hidden className="text-lg leading-none">
                  {flagOf(code)}
                </span>
                <span>{names.of(code) ?? code}</span>
                <span className="text-muted-foreground tabular-nums">+{callingCode(code)}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span aria-hidden className="h-6 w-px bg-foreground/10" />
        <input
          id="apply-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          required
          value={value}
          placeholder={example}
          aria-invalid={invalid || empty || undefined}
          aria-describedby={invalid || empty ? "apply-phone-error" : undefined}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            const typed = e.target.value;
            // A pasted international number: its own country, and the rest as typed.
            const named = countryOfTyped(typed, offered);
            if (named && named !== country) onCountryChange(named);
            onChange(typed);
          }}
          className="h-full min-w-0 flex-1 rounded-r-xl bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground/60 md:text-[15px]"
        />
      </div>
      {(invalid || empty) && (
        <p id="apply-phone-error" className="text-destructive text-sm">
          {empty ? t("required") : t("phoneInvalid", { country: names.of(country) ?? country, example })}
        </p>
      )}
    </div>
  );
}

/** The countries to offer: the catalog's (a country opened shows up without a release), else the known ones. */
export function useApplyCountries(): readonly string[] {
  const catalog = useQuery({ queryKey: ["business-catalog", ""], queryFn: () => getBusinessCatalog(), staleTime: Infinity, retry: false });
  const codes = catalog.data?.countries?.map((c) => c.code).filter(Boolean);
  return codes?.length ? codes : APPLY_COUNTRIES;
}
