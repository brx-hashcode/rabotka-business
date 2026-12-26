import { describe, expect, it } from "vitest";

import { englishHref, englishPath, englishUrl } from "./legacy-urls";

describe("englishPath", () => {
  it("renames the space and its pages", () => {
    expect(englishPath("/espace")).toBe("/app");
    expect(englishPath("/espace/offres")).toBe("/app/jobs");
    expect(englishPath("/espace/offres/nouvelle")).toBe("/app/jobs/new");
    expect(englishPath("/espace/offres/o1/modifier")).toBe("/app/jobs/o1/edit");
    expect(englishPath("/espace/analyse-cv/nouvelle")).toBe("/app/cv-screening/new");
    expect(englishPath("/espace/tri-cv/nouveau")).toBe("/app/cv-screening/new");
    expect(englishPath("/espace/tri-cv/s1")).toBe("/app/cv-screening/s1");
    expect(englishPath("/espace/reclamations/nouvelle")).toBe("/app/claims/new");
    expect(englishPath("/espace/entretiens/visio/r1")).toBe("/app/interviews/video/r1");
    expect(englishPath("/espace/discussions/c1")).toBe("/app/messages/c1");
    expect(englishPath("/espace/vivier")).toBe("/app/talent-pool");
    expect(englishPath("/espace/page-carrieres")).toBe("/app/careers-page");
    expect(englishPath("/espace/payer")).toBe("/app/pay");
  });

  it("renames a French page under /app, as e-mails already sent have it", () => {
    expect(englishPath("/app/abonnement")).toBe("/app/subscription");
    expect(englishPath("/app/payer/t1")).toBe("/app/pay/t1");
    expect(englishPath("/app/missions")).toBe("/app/missions");
    expect(englishPath("/app/jobs/o1")).toBe("/app/jobs/o1");
  });

  it("renames the candidates' pages, keeping slugs and tokens", () => {
    expect(englishPath("/carrieres/akieni")).toBe("/careers/akieni");
    expect(englishPath("/carrieres/akieni/OF-12")).toBe("/careers/akieni/OF-12");
    expect(englishPath("/carrieres/akieni/OF-12/postuler")).toBe("/careers/akieni/OF-12/apply");
    expect(englishPath("/carrieres/alertes/arreter/t1")).toBe("/careers/alerts/stop/t1");
    expect(englishPath("/carrieres/alertes/confirmer/t1")).toBe("/careers/alerts/confirm/t1");
    expect(englishPath("/carrieres/retrait/t1")).toBe("/careers/withdraw/t1");
    expect(englishPath("/carrieres/suivi/t1")).toBe("/careers/status/t1");
    expect(englishPath("/entretien/t1")).toBe("/interview/t1");
    expect(englishPath("/entretien/t1/entrainement")).toBe("/interview/t1/practice");
    expect(englishPath("/entretien/t1/entrainement/paiement")).toBe("/interview/t1/practice/payment");
    expect(englishPath("/visio/r1")).toBe("/video/r1");
  });

  it("renames the public site in both languages, keeping its content slugs", () => {
    expect(englishPath("/fonctionnalites/analyse-cv")).toBe("/features/analyse-cv");
    expect(englishPath("/ressources/organiser-ses-entretiens")).toBe("/resources/organiser-ses-entretiens");
    expect(englishPath("/logiciel-de-recrutement/afrique")).toBe("/recruitment-software/afrique");
    expect(englishPath("/a-propos")).toBe("/about");
    expect(englishPath("/en/fonctionnalites")).toBe("/en/features");
    expect(englishPath("/en/a-propos")).toBe("/en/about");
  });

  it("leaves English and look-alike paths alone", () => {
    for (const path of ["/", "/en", "/app/jobs", "/careers/akieni", "/ressources-humaines", "/espaces", "/contact", "/auth/sign-in"]) {
      expect(englishPath(path)).toBe(path);
    }
  });
});

describe("englishUrl", () => {
  const url = (path: string, query = "") => {
    const r = englishUrl(path, new URLSearchParams(query));
    return r && `${r.pathname}${r.search.size ? `?${r.search}` : ""}`;
  };

  it("renames parameter names and values", () => {
    expect(url("/espace/offres/o1", "candidature=a1&vue=tableau")).toBe("/app/jobs/o1?application=a1&view=board");
    expect(url("/espace/entretiens", "onglet=passes")).toBe("/app/interviews?tab=past");
    expect(url("/espace/entretiens", "vue=calendrier&periode=semaine")).toBe("/app/interviews?view=calendar&period=week");
    expect(url("/espace/abonnement", "onglet=formule")).toBe("/app/subscription?tab=plan");
    expect(url("/espace/abonnement", "periode=actuelle")).toBe("/app/subscription?period=current");
    expect(url("/espace/entretiens", "entretien=i1")).toBe("/app/interviews?interview=i1");
    expect(url("/carrieres/akieni", "alertes=1")).toBe("/careers/akieni?alerts=1");
    expect(url("/carrieres/akieni/OF-1", "source=alerte")).toBe("/careers/akieni/OF-1?source=alert");
    expect(url("/careers/akieni/OF-1", "source=alerte")).toBe("/careers/akieni/OF-1?source=alert");
    expect(url("/app/jobs", "onglet=draft")).toBe("/app/jobs?tab=draft");
  });

  it("opens a candidature from an e-mail on its offer in one step", () => {
    expect(url("/espace/candidatures/a1", "offre=o1")).toBe("/app/jobs/o1?application=a1");
    expect(url("/espace/candidatures/a1")).toBe("/app/applications?application=a1");
  });

  it("renames the page sign-in brings back to", () => {
    expect(url("/auth/sign-in", "next=/espace/offres?onglet=draft")).toBe(
      `/auth/sign-in?next=${encodeURIComponent("/app/jobs?tab=draft")}`,
    );
  });

  it("is null when the address is already English", () => {
    expect(url("/app/jobs/o1", "application=a1&view=board")).toBeNull();
    expect(url("/careers/akieni", "source=linkedin")).toBeNull();
    expect(url("/auth/sign-in", "next=/app/jobs")).toBeNull();
  });
});

describe("englishHref", () => {
  it("keeps the hash and other sites", () => {
    expect(englishHref("/espace/offres?onglet=draft#top")).toBe("/app/jobs?tab=draft#top");
    expect(englishHref("/a-propos#equipe")).toBe("/about#equipe");
    expect(englishHref("https://example.com/espace")).toBe("https://example.com/espace");
  });
});
