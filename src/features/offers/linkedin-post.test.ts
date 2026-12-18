import { describe, expect, it } from "vitest";

import type { LinkedinInfo, LinkedinPost } from "#/lib/api/linkedin-controller";
import { defaultLinkedinText, descriptionExcerpt, linkedinDialogState } from "./linkedin-post";

const account = (expired = false): LinkedinInfo => ({
  available: true,
  account: { name: "Awa", pictureUrl: null, connectedAt: "", expired },
});
const post = (status: LinkedinPost["status"]): LinkedinPost => ({
  id: "p",
  status,
  authorName: "Awa",
  url: null,
  error: null,
  createdAt: "",
  publishedAt: null,
  imageUrl: null,
});

const offer = {
  title: "Agent d'entretien de bureaux",
  companyName: "ZuaFood",
  employmentType: "MISSION" as const,
  isRemote: false,
  city: "Brazzaville",
  amount: 1000,
  currency: "XAF",
  paymentFlow: "HOURLY" as const,
  scheduledAt: "2026-11-14T08:00:00.000Z",
  description: "Entretien des bureaux et des sanitaires. Horaires du matin, du lundi au vendredi.",
  categoryName: "Nettoyage",
  url: "https://business.rabotka.work/careers/zuafood/RBT-YWK78?source=linkedin",
};

describe("defaultLinkedinText", () => {
  it("says who hires, the job, the essentials and where to apply", () => {
    expect(defaultLinkedinText(offer)).toBe(
      [
        "🚀 ZuaFood recrute !",
        "Entretien des bureaux et des sanitaires. Horaires du matin, du lundi au vendredi.",
        "📌 Agent d'entretien de bureaux (H/F)\n💼 Mission · 📍 Brazzaville · 💰 1 000 FCFA / heure",
        "📅 Mission le 14 novembre",
        "👉 Fiche de poste et candidature en ligne, sans créer de compte : https://business.rabotka.work/careers/zuafood/RBT-YWK78?source=linkedin",
        "🔄 N'hésitez pas à partager cette offre autour de vous.",
        "#Recrutement #Emploi #ZuaFood #Brazzaville #Nettoyage",
      ].join("\n\n"),
    );
  });

  it("reads an ad written with the AI: its question, its documents, its deadline", () => {
    const description = [
      "Qui sommes-nous\nMMC est une société de paiement mobile.",
      "Le poste\nVous maîtrisez la détection de fraude ? Nous recherchons un spécialiste pour protéger nos clients.",
      "Vos missions\n- Analyser les transactions suspectes",
      "Dossier de candidature\n- Un CV à jour\n- Lettre de motivation\n- Récépissé de l’ACPE avec attestation de diplôme",
    ].join("\n\n");
    const text = defaultLinkedinText({
      ...offer,
      title: "Spécialiste en prévention de la fraude",
      companyName: "MMC",
      employmentType: "CDI",
      amount: null,
      countryName: "Congo",
      scheduledAt: new Date(2026, 5, 5, 23, 59).toISOString(),
      description,
    });
    expect(text).toContain(
      "🚀 MMC recrute !\n\nVous maîtrisez la détection de fraude ? Nous recherchons un spécialiste pour protéger nos clients.\n\n📌 Spécialiste en prévention de la fraude (H/F)\n💼 CDI · 📍 Brazzaville, Congo",
    );
    expect(text).toContain("📋 Dossier de candidature :\n- Un CV à jour\n- Lettre de motivation\n- Récépissé de l’ACPE avec attestation de diplôme");
    // The end of the day is the date alone; another hour is said.
    expect(text).toContain("🗓️ Date limite : 5 juin 2026\n");
    expect(defaultLinkedinText({ ...offer, employmentType: "CDI", scheduledAt: new Date(2026, 5, 5, 18, 0).toISOString() })).toContain(
      "🗓️ Date limite : 5 juin 2026 à 18:00",
    );
    expect(text).not.toContain("MMC est une société");
    expect(text).toContain("#MMC #Brazzaville #Congo");
  });

  it("does not repeat the city in the country", () => {
    expect(defaultLinkedinText({ ...offer, countryName: "Congo-Brazzaville" })).toContain("📍 Brazzaville · ");
  });

  it("says the pay in the offer's currency (dollars in the DRC)", () => {
    expect(defaultLinkedinText({ ...offer, amount: 50, currency: "USD" })).toContain("💰 50 $ / heure");
  });

  it("is in English for an offer in English, with no (H/F)", () => {
    const text = defaultLinkedinText({ ...offer, title: "Office cleaner", description: "We are looking for an office cleaner to keep our offices clean." });
    expect(text).toContain("🚀 ZuaFood is hiring!");
    expect(text).toContain("📌 Office cleaner\n");
    expect(text).toContain("Know someone who fits?");
  });

  it("can leave the hashtags out (WhatsApp)", () => {
    const text = defaultLinkedinText(offer, { hashtags: false });
    expect(text).not.toContain("#");
    expect(text).toContain(offer.url);
  });

  it("leaves out what the offer does not say", () => {
    const text = defaultLinkedinText({ ...offer, employmentType: "CDI", amount: null, city: null, categoryName: null, description: "" });
    expect(text).toContain("💼 CDI\n\n🗓️ Date limite : 14 novembre 2026");
    expect(text).not.toMatch(/💰|📋/);
    expect(text).toMatch(/#Recrutement #Emploi #ZuaFood$/);
  });

  it("stays well within LinkedIn's 3000 characters", () => {
    const long = `Le poste\n${"Une phrase assez longue pour remplir la page. ".repeat(80)}`;
    expect(defaultLinkedinText({ ...offer, description: long }).length).toBeLessThan(1000);
  });
});

describe("descriptionExcerpt", () => {
  it("cuts a long description at a sentence, else at a word", () => {
    const long = `${"Une phrase assez longue pour remplir. ".repeat(15)}`;
    expect(descriptionExcerpt(long, 100).endsWith(".")).toBe(true);
    expect(descriptionExcerpt("mot ".repeat(60), 50)).toMatch(/mot…$/);
  });
});

describe("linkedinDialogState", () => {
  it("falls back to the share link when LinkedIn is not set up", () => {
    expect(linkedinDialogState(undefined, undefined)).toBe("share");
    expect(linkedinDialogState({ available: false, account: null }, [])).toBe("share");
  });

  it("points to the plans when the plan leaves LinkedIn out", () => {
    expect(linkedinDialogState({ available: true, included: false, account: null }, [])).toBe("upgrade");
  });

  it("asks to connect, or to connect again", () => {
    expect(linkedinDialogState({ available: true, account: null }, [])).toBe("connect");
    expect(linkedinDialogState(account(true), [])).toBe("expired");
  });

  it("follows the offer's posts", () => {
    expect(linkedinDialogState(account(), [])).toBe("ready");
    expect(linkedinDialogState(account(), [post("QUEUED")])).toBe("pending");
    expect(linkedinDialogState(account(), [post("FAILED"), post("PUBLISHED")])).toBe("posted");
    expect(linkedinDialogState(account(), [post("FAILED")])).toBe("ready");
  });
});
