import { describe, expect, it } from "vitest";

import { canHire, pageAllowed } from "./member-access";

describe("member access", () => {
  it("lets the administrator see every page", () => {
    for (const href of ["/app/subscription", "/app/team", "/app/organization", "/app/missions"]) {
      expect(pageAllowed("ADMIN", href)).toBe(true);
    }
  });

  it("keeps the account away from a recruiter, not the hiring", () => {
    expect(pageAllowed("RECRUITER", "/app/invoices")).toBe(false);
    expect(pageAllowed("RECRUITER", "/app/careers-page")).toBe(false);
    expect(pageAllowed("RECRUITER", "/app/team")).toBe(false);
    expect(pageAllowed("RECRUITER", "/app/jobs/new")).toBe(true);
    expect(pageAllowed("RECRUITER", "/app/messages")).toBe(true);
  });

  it("shows an evaluator the candidates only", () => {
    expect(pageAllowed("REVIEWER", "/app/applications")).toBe(true);
    expect(pageAllowed("REVIEWER", "/app/jobs")).toBe(true);
    expect(pageAllowed("REVIEWER", "/app/messages")).toBe(false);
    expect(pageAllowed("REVIEWER", "/app/missions/o1")).toBe(false);
    expect(canHire("REVIEWER")).toBe(false);
    expect(canHire("RECRUITER")).toBe(true);
  });

  it("matches a page, not a page that merely starts the same", () => {
    expect(pageAllowed("RECRUITER", "/app/equipement")).toBe(true);
  });

  it("shows only what everyone sees while the role loads", () => {
    expect(pageAllowed(undefined, "/app/subscription")).toBe(false);
    expect(pageAllowed(undefined, "/app")).toBe(true);
  });
});
