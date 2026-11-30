import { describe, expect, it } from "vitest";

import { currencyOption, formatMoney } from "./money";


describe("money labels", () => {
  it("says FCFA for both CFA francs", () => {
    expect(formatMoney(1250, "XAF")).toBe("1\u202f250 FCFA");
  });

  it("says dollars with cents only when there are some", () => {
    expect(formatMoney(1.7, "USD")).toBe("1,70 $");
    expect(formatMoney(43, "USD")).toBe("43 $");
  });

  it("groups and marks decimals as the reader's language does", () => {
    expect(formatMoney(1250, "XAF", "en")).toBe("1,250 FCFA");
    expect(formatMoney(1.7, "USD", "en")).toBe("$1.70");
  });
});

describe("currency options", () => {
  it("names each currency for the picker", () => {
    expect(currencyOption("XAF")).toBe("FCFA · XAF");
    expect(currencyOption("USD")).toBe("USD · dollar des États-Unis");
    expect(currencyOption("USD", "en")).toBe("USD · US Dollar");
  });
});
