import { describe, expect, it } from "vitest";

import { MESSAGES } from "#/i18n/messages";
import { FEATURE_SLUGS, featureGroups, features } from "./content";
import { featurePage } from "./site-content";

/** A feature is its entry in content.ts and its words in each language: none goes without the other. */
describe.each(Object.keys(MESSAGES) as (keyof typeof MESSAGES)[])("the site's features in %s", (locale) => {
  const copy = MESSAGES[locale].siteCopy;
  const all = features(copy);

  it("each have their card, page and preview words", () => {
    for (const f of all) {
      expect(f.label, f.id).toBeTruthy();
      expect(f.points.length, f.id).toBeGreaterThan(0);
      const page = featurePage(copy, f.id as Parameters<typeof featurePage>[1]);
      expect(page.heading, f.id).toBeTruthy();
      expect(page.benefits.length, f.id).toBeGreaterThanOrEqual(3);
      expect(page.benefits.length, f.id).toBeLessThanOrEqual(6);
      expect(copy.mockups[f.id as keyof typeof copy.mockups], f.id).toBeTruthy();
      // A step shown with a photo has one.
      for (const step of page.steps ?? []) expect(step.photo, `${f.id}: ${step.title}`).toMatch(/^\/media\//);
    }
  });

  it("each sit in one stage of the hire", () => {
    const placed = featureGroups(copy).flatMap((g) => g.ids);
    expect([...placed].sort()).toEqual(all.map((f) => f.id).sort());
    expect(new Set(FEATURE_SLUGS).size).toBe(FEATURE_SLUGS.length);
  });

  it("never name a price", () => {
    const text = JSON.stringify({ features: copy.features, pages: copy.featurePages, faq: copy.faq });
    expect(text).not.toMatch(/\d\s?(FCFA|XAF|\$|€)|(FCFA|XAF|\$|€)\s?\d/);
  });
});
