import { describe, expect, it } from "vitest";

import { labelsIn } from "#/i18n/test-translators";
import { candidateSource, sourceLabel, visitSource } from "./candidate-source";

describe("candidateSource", () => {
  it("trusts a clean ?source= first", () => {
    // A colleague's cooptation link (referral.ts in the backend).
    expect(candidateSource("ref-abcd2345", "", "x")).toBe("ref-abcd2345");
    expect(candidateSource("jooble", "https://www.google.com/", "business.rabotka.work")).toBe("jooble");
  });

  it("names the site that sent the visitor", () => {
    expect(candidateSource(null, "https://www.google.cg/search?q=emploi", "x")).toBe("google");
    expect(candidateSource(null, "https://l.facebook.com/", "x")).toBe("facebook");
    expect(candidateSource(null, "https://lnkd.in/abc", "x")).toBe("linkedin");
  });

  it("falls back on direct, and ignores its own pages and odd values", () => {
    expect(candidateSource(null, "", "x")).toBe("direct");
    expect(candidateSource(null, "https://business.rabotka.work/careers", "business.rabotka.work")).toBe("direct");
    expect(candidateSource("<b>", "", "x")).toBe("direct");
  });
});

describe("sourceLabel", () => {
  it("says it in words, even for a site it does not know", () => {
    expect(sourceLabel("qr", labelsIn("fr"))).toBe("Affiche (QR code)");
    expect(sourceLabel("qr", labelsIn("en"))).toBe("Poster (QR code)");
    expect(sourceLabel("referral", labelsIn("fr"))).toBe("Cooptation");
    expect(sourceLabel("referral", labelsIn("en"))).toBe("Staff referral");
    expect(sourceLabel("alert", labelsIn("fr"))).toBe("Alerte e-mail");
    // www.rabotka.work/job-board.
    expect(sourceLabel("job-board", labelsIn("fr"))).toBe("Offres Rabotka");
    expect(sourceLabel("job-board", labelsIn("en"))).toBe("Rabotka job board");
    // A key stored before 2026-12-09, until the migration has run.
    expect(sourceLabel("cooptation", labelsIn("fr"))).toBe("Cooptation");
    expect(sourceLabel("emploicg", labelsIn("fr"))).toBe("Emploicg");
  });
});

describe("visitSource", () => {
  const own = "business.rabotka.work";
  it("keeps the visit's source while the candidate moves between offers", () => {
    expect(visitSource(null, `https://${own}/careers/acme`, own, "ref-abcd2345")).toBe("ref-abcd2345");
    expect(visitSource(null, `https://${own}/careers/acme`, own, null)).toBe("direct");
  });
  it("lets a new link or another site speak for itself", () => {
    expect(visitSource("linkedin", `https://${own}/x`, own, "ref-abcd2345")).toBe("linkedin");
    expect(visitSource(null, "https://www.google.com/", own, "ref-abcd2345")).toBe("google");
    // Typed in or opened from an app: a new visit, not the old one's source.
    expect(visitSource(null, "", own, "ref-abcd2345")).toBe("direct");
  });
});
