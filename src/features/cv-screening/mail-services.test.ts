import { describe, expect, it } from "vitest";

import { connectErrorCode, hostGuide, mailboxService, serviceLabel, serviceOf } from "./mail-services";

describe("mail services", () => {
  it("guides the services that want an application password", () => {
    expect(serviceOf("awa@gmail.com")).toMatchObject({ service: "gmail", appPassword: true, url: "https://myaccount.google.com/apppasswords" });
    expect(serviceOf("A@Yahoo.FR")).toMatchObject({ service: "yahoo", appPassword: true });
    expect(serviceOf("a@icloud.com")).toMatchObject({ service: "icloud" });
    // Zoho takes the usual password unless two-step verification is on.
    expect(serviceOf("a@zoho.eu")).toMatchObject({ service: "zoho", appPassword: false });
  });

  it("says Outlook and Proton cannot be connected", () => {
    expect(serviceOf("a@outlook.com")).toBe("microsoft");
    expect(serviceOf("a@hotmail.fr")).toBe("microsoft");
    expect(serviceOf("a@proton.me")).toBe("proton");
  });

  it("knows nothing of a company domain before the server looks", () => {
    expect(serviceOf("rh@entreprise.cg")).toBeNull();
    expect(serviceOf("pas une adresse")).toBeNull();
  });

  it("names a connected mailbox by its service, or not at all", () => {
    expect(mailboxService({ email: "rh@entreprise.cg", server: "imap.gmail.com" })).toBe("gmail");
    expect(serviceLabel({ email: "a@gmail.com", server: "imap.gmail.com" })).toBe("Gmail");
    expect(serviceLabel({ email: "rh@entreprise.cg", server: "mail.entreprise.cg" })).toBeNull();
  });

  it("explains the password for the host picked for a company address", () => {
    expect(hostGuide("google")).toMatchObject({ label: "Google Workspace", appPassword: true });
    expect(hostGuide("zoho")).toMatchObject({ appPassword: false });
    expect(hostGuide("microsoft")).toBe("microsoft");
    expect(hostGuide("ovh")).toBeNull();
  });

  it("reads the server's refusal codes, and only those", () => {
    expect(connectErrorCode({ body: { code: "MAILBOX_APP_PASSWORD" } })).toBe("MAILBOX_APP_PASSWORD");
    expect(connectErrorCode({ body: { code: "SOMETHING_ELSE" } })).toBeNull();
    expect(connectErrorCode(new Error("network"))).toBeNull();
  });
});
