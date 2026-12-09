"use client";

import { useTranslations } from "next-intl";
import { IconCircleCheckFilled, IconDeviceMobile } from "@tabler/icons-react";

import { cn } from "#/lib/utils";
import type { MobileMoney } from "../use-mobile-money";
import { CountryPicker, Flag } from "./country-picker";

/**
 * The mobile-money form, numbered: the number's country (when the gateway
 * charges in several), the network, the number. Enter in the number pays.
 */
export function MobileMoneyFields({
  mm,
  idPrefix = "pay",
  onCountry,
  onSubmit,
}: Readonly<{
  mm: MobileMoney;
  idPrefix?: string;
  /** After another country is chosen (to clear an error about the old number). */
  onCountry?: () => void;
  onSubmit: () => void;
}>) {
  const t = useTranslations("subscription.pay");
  const several = mm.covered.length > 1;
  return (
    <>
      {several && (
        <div className="space-y-3">
          <label htmlFor={`${idPrefix}-country`} className="flex items-center gap-2 font-medium text-sm">
            <StepNumber n={1} />
            {t("country")}
          </label>
          <CountryPicker
            id={`${idPrefix}-country`}
            value={mm.country}
            onChange={(next) => {
              if (mm.chooseCountry(next)) onCountry?.();
            }}
            countries={mm.covered}
            payerCountry={mm.payerCountry}
          />
          {mm.payerNotCovered && <p className="text-muted-foreground text-xs">{t("notCovered")}</p>}
        </div>
      )}

      {mm.operators.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="mb-3 flex items-center gap-2 font-medium text-sm">
            <StepNumber n={several ? 2 : 1} />
            {t("operator")}
          </legend>
          <div role="radiogroup" aria-label={t("operatorLabel")} className="grid grid-cols-2 gap-3">
            {mm.operators.map((o) => {
              const on = mm.selected?.code === o.code;
              return (
                <button
                  key={o.code}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => mm.setOperator(o.code)}
                  className={cn(
                    "relative flex h-20 items-center gap-3 rounded-2xl bg-page px-4 text-left transition-shadow",
                    on ? "ring-2 ring-whatsapp-dark" : "hover:ring-2 hover:ring-foreground/10",
                  )}
                >
                  {o.logo ? (
                    // A gateway-hosted logo: nothing next/image could optimise.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.logo} alt="" className="size-11 rounded-xl bg-white object-contain p-1" />
                  ) : (
                    <span className="flex size-11 items-center justify-center rounded-xl bg-card">
                      <IconDeviceMobile className="size-5" />
                    </span>
                  )}
                  <span className="font-semibold">{o.label}</span>
                  {on && <IconCircleCheckFilled className="absolute top-2.5 right-2.5 size-5 text-whatsapp-dark" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="space-y-3">
        <label htmlFor={`${idPrefix}-phone`} className="flex items-center gap-2 font-medium text-sm">
          <StepNumber n={(several ? 1 : 0) + (mm.operators.length > 0 ? 1 : 0) + 1} />
          {t("phone")}
        </label>
        <div className="flex h-14 items-center rounded-2xl bg-page focus-within:ring-2 focus-within:ring-whatsapp-dark">
          <span className="flex h-full items-center gap-2 pr-3 pl-4 font-semibold text-base">
            {mm.current && <Flag country={mm.current} />}+{mm.dial}
          </span>
          <span aria-hidden className="h-6 w-px bg-foreground/10" />
          <input
            id={`${idPrefix}-phone`}
            inputMode="tel"
            autoComplete="tel-national"
            value={mm.digits}
            onChange={(e) => mm.setDigits(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSubmit()}
            placeholder={mm.placeholder}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-lg tracking-wide outline-none placeholder:text-muted-foreground/60"
          />
        </div>
        <p className="text-muted-foreground text-xs">{t("phoneHint")}</p>
      </div>
    </>
  );
}

function StepNumber({ n }: Readonly<{ n: number }>) {
  return <span className="flex size-6 items-center justify-center rounded-full bg-brand-lime font-semibold text-[#0f2414] text-xs">{n}</span>;
}
