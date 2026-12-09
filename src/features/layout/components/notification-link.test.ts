import { describe, expect, it } from "vitest";

import { espaceLink } from "./notification-bell";

describe("espaceLink", () => {
  it("sends the employer notifications to their page in the space", () => {
    expect(espaceLink("/candidatures/a1")).toBe("/app/applications?application=a1");
    expect(espaceLink("/missions/o1")).toBe("/app/jobs/o1");
    expect(espaceLink("/job-offers/o1")).toBe("/app/jobs/o1");
    expect(espaceLink("/discussions/c1")).toBe("/app/messages/c1");
    expect(espaceLink("/claims/new")).toBe("/app/claims/new");
    expect(espaceLink("/claims/k1")).toBe("/app/claims/k1");
    expect(espaceLink("/app/subscription")).toBe("/app/subscription");
  });
  it("opens the offer on the candidature a notice names", () => {
    expect(espaceLink("/missions/o1?candidature=a1")).toBe("/app/jobs/o1?application=a1");
    expect(espaceLink("/candidatures/a1?offre=o1")).toBe("/app/jobs/o1?application=a1");
    // Without the offer, Candidatures finds it and forwards there.
    expect(espaceLink("/app/applications?application=a1")).toBe("/app/applications?application=a1");
  });
  it("renames the space's links stored before the English addresses", () => {
    expect(espaceLink("/espace/offres/o1?candidature=a1")).toBe("/app/jobs/o1?application=a1");
    expect(espaceLink("/espace/candidatures/a1?offre=o1")).toBe("/app/jobs/o1?application=a1");
    expect(espaceLink("/espace/entretiens?compte-rendu=i1")).toBe("/app/interviews?report=i1");
    expect(espaceLink("/espace/abonnement?periode=formules")).toBe("/app/subscription?period=plans");
  });
  it("has no page for the worker-side links", () => {
    expect(espaceLink("/portefeuille")).toBeNull();
    expect(espaceLink("/applications/a1")).toBeNull();
    expect(espaceLink(null)).toBeNull();
  });
});
