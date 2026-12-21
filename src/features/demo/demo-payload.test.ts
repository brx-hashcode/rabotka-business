import { describe, expect, it } from "vitest";

import { demoPayload } from "./demo-payload";

const form = {
  firstName: "Grâce",
  lastName: "Mabiala",
  email: "grace@exemple.cg",
  phone: "06 991 7686",
  company: "Akieni",
  jobTitle: "",
  country: "CG",
  companySize: "",
  interests: ["analyse-cv"],
  message: "",
  botCheck: "",
};

describe("demoPayload", () => {
  it("sends only what the backend takes, never the form's trap field", () => {
    const sent = demoPayload(form);
    expect(sent).not.toHaveProperty("botCheck");
    expect(sent).toEqual({
      firstName: "Grâce",
      lastName: "Mabiala",
      email: "grace@exemple.cg",
      phone: "242 06 991 7686",
      company: "Akieni",
      jobTitle: undefined,
      country: "CG",
      companySize: undefined,
      interests: ["analyse-cv"],
      message: undefined,
      website: undefined,
    });
  });

  it("passes the trap on as `website` when a bot filled it", () => {
    expect(demoPayload({ ...form, botCheck: "spam" }).website).toBe("spam");
  });
});
