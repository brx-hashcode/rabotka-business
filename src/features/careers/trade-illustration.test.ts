import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { TRADE_FAMILIES, tradeIllustration, type TradeFamily } from "./trade-illustration";

const onDisk = (path: string) => existsSync(join(process.cwd(), "public", path));

describe("tradeIllustration", () => {
  it("has a light and a dark drawing for every family", () => {
    for (const family of Object.keys(TRADE_FAMILIES) as TradeFamily[]) {
      const { light, dark } = tradeIllustration(TRADE_FAMILIES[family][0]);
      expect(light).toBe(`/illustrations/trades/${family}.svg`);
      expect(onDisk(light) && onDisk(dark)).toBe(true);
    }
  });

  it("places each métier in one family only", () => {
    const all = Object.values(TRADE_FAMILIES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it("draws the general picture for « Autre », an unknown métier or none", () => {
    for (const slug of ["autre", "metier-ajoute-plus-tard", null, undefined]) {
      const { light, dark } = tradeIllustration(slug);
      expect(light).toBe("/illustrations/job-offers.svg");
      expect(onDisk(light) && onDisk(dark)).toBe(true);
    }
  });
});
