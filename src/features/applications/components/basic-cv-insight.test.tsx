// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it } from "vitest";

import cv from "#/i18n/messages/fr/cv.json";
import offers from "#/i18n/messages/fr/offers.json";
import type { BasicCv } from "#/lib/api/careers-controller";
import { BasicCvInsight } from "./basic-cv-insight";

const show = (value: BasicCv) =>
  render(
    <NextIntlClientProvider locale="fr" messages={{ offers, cv }} timeZone="UTC">
      <BasicCvInsight cv={value} />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

it("says what the CV names, what it does not, and that no AI read it", () => {
  show({
    readable: true,
    marks: [
      { key: "trade", mark: 100 },
      { key: "experience", mark: 50 },
    ],
    found: [{ fr: "Excel", en: "Excel" }],
    missing: [{ fr: "Anglais", en: "English" }],
    experience: { found: 18, asked: 36 },
  });
  expect(screen.getByText(/sans IA/)).toBeTruthy();
  expect(screen.getByText("Excel")).toBeTruthy();
  expect(screen.getByText("Anglais")).toBeTruthy();
  expect(screen.getByText("Expérience : 1,5 sur 3 ans demandés")).toBeTruthy();
});

it("lists no skill when the offer names none", () => {
  show({ readable: true, marks: [{ key: "keywords", mark: 40 }], found: [], missing: [], experience: null });
  expect(screen.queryByText("Trouvé dans le CV")).toBeNull();
});
