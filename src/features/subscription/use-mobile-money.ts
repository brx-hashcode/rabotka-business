"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { parsePhoneNumberFromString } from "libphonenumber-js";

import { getPaymentGateways } from "#/lib/api/payment-controller";
import type { PaymentOperator } from "#/lib/api/types";
import type { PayCountry } from "./components/country-picker";
import { phonePlaceholder } from "./phone-placeholder";

/** Each country the gateway has networks in, once, in the gateway's order. */
export function payCountries(all: readonly PaymentOperator[]): PayCountry[] {
  const out: PayCountry[] = [];
  for (const o of all) {
    if (!o.country || out.some((c) => c.code === o.country)) continue;
    out.push({
      code: o.country,
      name: o.countryName ?? o.country,
      flag: o.countryFlag,
      dialCode: o.dialCode,
      currency: o.currency,
    });
  }
  return out;
}

/** The number read and checked, ready for `pay/:token/initiate`. */
export type MobileMoneyPayer =
  | { ok: true; phone: string; operator?: string; label: string }
  | { ok: false; error: string };

/**
 * The mobile-money form's state, on the public pay API: the country (among
 * those the live gateway charges in, the payer's own first), its networks,
 * and the number. Shared by the business's pay page and the candidate's
 * practice payment, which have no other piece in common.
 */
/** `paymentGateway`: the request's own, when no gateway is said to be live. */
export function useMobileMoney(payerCountry: string | null, paymentGateway?: string | null) {
  const t = useTranslations("subscription.pay");
  const gateways = useQuery({ queryKey: ["payment-gateways"], queryFn: getPaymentGateways, staleTime: 10 * 60 * 1000 });
  const gateway = gateways.data?.gateways?.find((g) => g.key === (gateways.data?.active ?? paymentGateway));
  // Every country the gateway charges in, from its live configuration — none listed in code.
  const covered = useMemo(() => payCountries(gateway?.operators ?? []), [gateway]);
  const [pickedCountry, setPickedCountry] = useState<string | null>(null);
  // The payer's own country when it is covered, else Congo, else the first one.
  const country =
    pickedCountry ??
    (covered.find((c) => c.code === payerCountry) ?? covered.find((c) => c.code === "COG") ?? covered[0])?.code ??
    null;
  const current = covered.find((c) => c.code === country) ?? null;
  const payerNotCovered = !!payerCountry && covered.length > 0 && !covered.some((c) => c.code === payerCountry);
  const operators = useMemo<PaymentOperator[]>(() => {
    const all = gateway?.operators ?? [];
    // A gateway that does not say where its networks operate gets its whole list.
    if (!country || all.every((o) => !o.country)) return all;
    return all.filter((o) => o.country === country);
  }, [gateway, country]);

  const [operator, setOperator] = useState<string | null>(null);
  const selected = operators.find((o) => o.code === operator) ?? operators[0] ?? null;
  const [digits, setDigits] = useState("");

  const dial = selected?.dialCode ?? current?.dialCode ?? "242";
  // The network's own prefix (MTN 06, Airtel 05 in Congo).
  const example = phonePlaceholder(selected?.code, dial);
  const placeholder = example ?? t("numberPlaceholder");

  /** Another country: the networks and the number typed were for the old one. Says whether it changed. */
  function chooseCountry(next: string): boolean {
    if (next === country) return false;
    setPickedCountry(next);
    setOperator(null);
    setDigits("");
    return true;
  }

  function read(): MobileMoneyPayer {
    // The country's own rules: in Congo the leading 0 is part of the number
    // (+242 06 …), where elsewhere it is a trunk prefix to drop.
    const number = parsePhoneNumberFromString(digits, { defaultCallingCode: dial });
    if (!number?.isValid()) {
      return { ok: false, error: example ? t("invalidPhoneExample", { example }) : t("invalidPhone") };
    }
    if (gateway?.requiresOperator && !selected) return { ok: false, error: t("chooseOperator") };
    return {
      ok: true,
      phone: number.number,
      ...(gateway?.requiresOperator && selected ? { operator: selected.code } : {}),
      label: number.formatInternational(),
    };
  }

  return {
    gateways,
    gateway,
    /** The gateway is live: paying is possible. */
    available: !!gateways.data?.active,
    covered,
    country,
    current,
    payerCountry,
    payerNotCovered,
    chooseCountry,
    operators,
    selected,
    setOperator,
    digits,
    setDigits,
    dial,
    placeholder,
    read,
  };
}

export type MobileMoney = ReturnType<typeof useMobileMoney>;
