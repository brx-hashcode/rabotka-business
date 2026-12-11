import { describe, expect, it } from "vitest";

import { fromMailbox, isWhatsappPick, pickKey, togglePick, toPick, toWhatsappPick } from "./mail-picks";
import { mailRefs, whatsappRefs } from "./send-cv-batch";
import { readSessionInfo } from "./whatsapp/embedded-signup";

const mail = toPick("mb", { id: "m1", fromName: "Awa" }, { id: "1", name: "cv.pdf", size: 10, mime: "application/pdf" });
const wa = (id: string) =>
  toWhatsappPick("n1", {
    id,
    kind: "document",
    name: `cv-${id}.pdf`,
    mime: "application/pdf",
    caption: null,
    fromName: null,
    receivedAt: "2026-12-11T10:00:00Z",
    imported: false,
  });

describe("WhatsApp picks", () => {
  it("are told apart from mail picks, by key and by source", () => {
    expect(pickKey(wa("f1"))).toBe("wa:f1");
    expect(pickKey(mail)).toBe("mb:m1:1");
    expect(isWhatsappPick(wa("f1"))).toBe(true);
    expect(isWhatsappPick(mail)).toBe(false);
    expect(fromMailbox(mail, "mb")).toBe(true);
    expect(fromMailbox(wa("f1"), "mb")).toBe(false);
  });

  it("share the room with mail picks", () => {
    const two = togglePick(togglePick([], mail, 2), wa("f1"), 2);
    expect(two.map(pickKey)).toEqual(["mb:m1:1", "wa:f1"]);
    expect(togglePick(two, wa("f2"), 2)).toBe(two);
    expect(togglePick(two, wa("f1"), 2).map(pickKey)).toEqual(["mb:m1:1"]);
  });

  it("go as their own references, apart from the mail ones", () => {
    const picks = [mail, wa("f1"), wa("f2")];
    expect(mailRefs(picks)).toEqual([{ mailboxId: "mb", messageId: "m1", attachmentId: "1" }]);
    expect(whatsappRefs(picks)).toEqual([{ fileId: "f1" }, { fileId: "f2" }]);
  });
});

describe("readSessionInfo", () => {
  const finish = JSON.stringify({
    type: "WA_EMBEDDED_SIGNUP",
    event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    data: { waba_id: "w1", phone_number_id: "p1" },
  });

  it("reads the ids Meta's popup posts when it is done", () => {
    expect(readSessionInfo("https://www.facebook.com", finish)).toEqual({ kind: "finish", wabaId: "w1", phoneNumberId: "p1" });
    expect(
      readSessionInfo("https://business.facebook.com", { type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "w", phone_number_id: "p" } }),
    ).toEqual({ kind: "finish", wabaId: "w", phoneNumberId: "p" });
  });

  it("tells a cancel and an error apart", () => {
    expect(readSessionInfo("https://www.facebook.com", JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL", data: {} }))).toEqual({
      kind: "cancel",
    });
    expect(
      readSessionInfo("https://www.facebook.com", JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", event: "ERROR", data: { error_message: "x" } })),
    ).toEqual({ kind: "error", message: "x" });
  });

  it("ignores anything not from Facebook, or not Embedded Signup", () => {
    expect(readSessionInfo("https://evil.test", finish)).toBeNull();
    expect(readSessionInfo("https://facebook.com.evil.test", finish)).toBeNull();
    expect(readSessionInfo("https://www.facebook.com", "not json")).toBeNull();
    expect(readSessionInfo("https://www.facebook.com", JSON.stringify({ type: "OTHER" }))).toBeNull();
  });
});
