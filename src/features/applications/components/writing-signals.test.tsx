// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it } from "vitest";

import offers from "#/i18n/messages/fr/offers.json";
import type { WritingSignals as Signals } from "#/lib/api/careers-controller";
import { WritingSignals } from "./writing-signals";

const show = (signals: Signals) =>
  render(
    <NextIntlClientProvider locale="fr" messages={{ offers }} timeZone="UTC">
      <WritingSignals signals={signals} />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

it("says what each hint rests on, and that none is proof", () => {
  show({
    answers: [
      {
        label: "Pourquoi vous ?",
        pasted: 95,
        similarTo: [{ applicationId: "a2", name: "Jean Mbemba", percent: 90 }],
        ai: [{ quote: "Bien sûr, voici", why: "reste de conversation" }],
      },
    ],
    cv: null,
  });
  expect(screen.getByText("Réponse collée à 95 %.")).toBeTruthy();
  expect(screen.getByText("Presque identique à la réponse de Jean Mbemba.")).toBeTruthy();
  expect(screen.getByText("« Bien sûr, voici »")).toBeTruthy();
  expect(screen.getByText(/pas une preuve/)).toBeTruthy();
  expect(screen.queryByText("CV")).toBeNull();
});

it("says only what there is", () => {
  show({ answers: [], cv: [{ quote: "[Nom de l'entreprise]", why: "champ à remplir" }] });
  expect(screen.getByText("Peut-être rédigé avec une IA :")).toBeTruthy();
  expect(screen.queryByText(/collée/)).toBeNull();
});
