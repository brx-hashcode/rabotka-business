import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { isCrossSiteWrite, isMarketingPath } from "./proxy";

const req = (method: string, headers: Record<string, string>) => ({ method, headers: new Headers(headers) });

describe("isCrossSiteWrite", () => {
  it("refuses a write from another site", () => {
    expect(isCrossSiteWrite(req("POST", { origin: "https://evil.example", host: "business.rabotka.work" }))).toBe(true);
    expect(isCrossSiteWrite(req("DELETE", { origin: "null", host: "business.rabotka.work" }))).toBe(true);
  });

  it("lets same-origin writes, reads and Origin-less calls through", () => {
    expect(isCrossSiteWrite(req("POST", { origin: "https://business.rabotka.work", host: "business.rabotka.work" }))).toBe(false);
    expect(
      isCrossSiteWrite(req("PATCH", { origin: "https://business.rabotka.work", host: "internal:3000", "x-forwarded-host": "business.rabotka.work" })),
    ).toBe(false);
    expect(isCrossSiteWrite(req("GET", { origin: "https://evil.example", host: "business.rabotka.work" }))).toBe(false);
    expect(isCrossSiteWrite(req("POST", { host: "business.rabotka.work" }))).toBe(false);
  });
});

describe("isMarketingPath", () => {
  it("opens the public site's pages", () => {
    for (const path of [
      "/features",
      "/features/analyse-cv",
      "/resources",
      "/resources/organiser-ses-entretiens",
      "/about",
      "/contact",
      "/demo",
    ]) {
      expect(isMarketingPath(path)).toBe(true);
    }
  });

  it("keeps the space and look-alike paths behind the session", () => {
    for (const path of ["/app", "/app/jobs", "/demonstration", "/contacts", "/ressources-humaines"]) {
      expect(isMarketingPath(path)).toBe(false);
    }
  });
});

function proxyOn(host: string, path: string, mod: typeof import("./proxy")) {
  return mod.proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }));
}

describe("languages", () => {
  // OFFERED_LOCALES is read when the module loads: each case loads it afresh.
  async function load(english: boolean) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_OFFER_ENGLISH", english ? "1" : "");
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    const { proxy } = await import("./proxy");
    return (path: string, { cookie = "", lang = "" } = {}) =>
      proxy(new NextRequest(`https://business.rabotka.work${path}`, { headers: { cookie, "accept-language": lang } }));
  }
  const locale = (res: Response) => res.headers.get("x-middleware-request-x-rb-locale");
  const location = (res: Response) => res.headers.get("location")?.replace("https://business.rabotka.work", "");
  const rewrite = (res: Response) => res.headers.get("x-middleware-rewrite")?.replace("https://business.rabotka.work", "");

  afterEach(() => vi.unstubAllEnvs());

  it("renders every page from its language folder, which is never an address", async () => {
    const get = await load(true);
    expect(rewrite(get("/"))).toBe("/fr");
    expect(rewrite(get("/features?x=1"))).toBe("/fr/features?x=1");
    expect(rewrite(get("/careers/acme/RBT-1"))).toBe("/fr/careers/acme/RBT-1");
    expect(rewrite(get("/app/jobs", { cookie: "rb_rt=x; rb_lang=en" }))).toBe("/en/app/jobs");
    const folder = get("/fr/about?x=1");
    expect(folder.status).toBe(308);
    expect(location(folder)).toBe("/about?x=1");
    expect(location(get("/fr"))).toBe("/");
  });

  it("serves a page's share image and icon at the address Next gives them", async () => {
    const get = await load(true);
    for (const path of ["/fr/careers/acme/RBT-1/opengraph-image", "/fr/careers/acme/icon", "/en/careers/acme/RBT-1/twitter-image-x1"]) {
      const res = get(path);
      expect(res.headers.get("location")).toBeNull();
      expect(rewrite(res)).toBeUndefined();
    }
  });

  it("keeps every host but production out of search engines", async () => {
    await load(true);
    const mod = await import("./proxy");
    expect(proxyOn("business.rabotka.work", "/features", mod).headers.get("x-robots-tag")).toBeNull();
    const preview = proxyOn("business-rabotka.preview.test", "/features", mod);
    expect(preview.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("tells the demo page, built ahead, which country the visitor is in", async () => {
    await load(true);
    const { proxy } = await import("./proxy");
    const at = (path: string, country: string) =>
      proxy(new NextRequest(`https://business.rabotka.work${path}`, { headers: { "cf-ipcountry": country } }));
    expect(at("/demo", "cd").cookies.get("rb-visitor-country")?.value).toBe("CD");
    expect(at("/demo", "XX1").cookies.get("rb-visitor-country")).toBeUndefined();
    expect(at("/features", "CD").cookies.get("rb-visitor-country")).toBeUndefined();
  });

  it("leaves the stream handlers unrewritten, behind the session", async () => {
    const get = await load(true);
    expect(rewrite(get("/stream/cv-chat/s/r", { cookie: "rb_rt=x" }))).toBeUndefined();
    expect(location(get("/stream/cv-chat/s/r"))).toBe("/auth/sign-in?next=%2Fstream%2Fcv-chat%2Fs%2Fr");
  });

  it("stays French, with no /en pages, while English is not offered", async () => {
    const get = await load(false);
    expect(locale(get("/features", { lang: "en-US" }))).toBe("fr");
    expect(locale(get("/auth/sign-in", { cookie: "rb_lang=en" }))).toBe("fr");
    // No /en page: a path no route has, so a 404, in French.
    const english = get("/en/features");
    expect(locale(english)).toBe("fr");
    expect(rewrite(english)).toBe("/fr/en/features");
    expect(location(get("/contact?lang=en"))).toBe("/contact");
  });

  it("sends an English reader of the public site to its /en URL", async () => {
    const get = await load(true);
    expect(location(get("/features?x=1", { lang: "en-US,en;q=0.9" }))).toBe("/en/features?x=1");
    expect(location(get("/", { cookie: "rb_lang=en" }))).toBe("/en");
    expect(locale(get("/features", { lang: "en", cookie: "rb_lang=fr" }))).toBe("fr");
  });

  it("serves /en/… as the French route, in English, and remembers it", async () => {
    const get = await load(true);
    const res = get("/en/features/analyse-cv");
    expect(locale(res)).toBe("en");
    expect(rewrite(res)).toBe("/en/features/analyse-cv");
    expect(res.headers.get("set-cookie")).toContain("rb_lang=en");
    // Not the public site: no English URL, so a path no route has (a 404, said in English).
    const space = get("/en/app");
    expect(rewrite(space)).toBe("/en/en/app");
    expect(locale(space)).toBe("en");
  });

  it("switches with ?lang and keeps the space's URLs", async () => {
    const get = await load(true);
    const toEnglish = get("/app/jobs?tab=2&lang=en", { cookie: "rb_rt=x" });
    expect(location(toEnglish)).toBe("/app/jobs?tab=2");
    expect(toEnglish.headers.get("set-cookie")).toContain("rb_lang=en");
    expect(location(get("/en/contact?lang=fr"))).toBe("/contact");
    expect(location(get("/contact?lang=en"))).toBe("/en/contact");
    expect(locale(get("/app", { cookie: "rb_rt=x; rb_lang=en" }))).toBe("en");
  });

  it("keeps candidate pages in French whatever the visitor reads", async () => {
    const get = await load(true);
    expect(locale(get("/careers/acme", { cookie: "rb_lang=en", lang: "en" }))).toBe("fr");
    expect(locale(get("/interview/tok", { cookie: "rb_lang=en" }))).toBe("fr");
  });

  it("asks the backend for the visitor's language", async () => {
    const get = await load(true);
    const res = get("/api/v1/business/me", { cookie: "rb_lang=en", lang: "fr" });
    expect(res.headers.get("x-middleware-request-accept-language")).toBe("en");
  });
});

describe("French addresses", () => {
  async function load() {
    vi.resetModules();
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    const { proxy } = await import("./proxy");
    return (path: string, cookie = "") => proxy(new NextRequest(`https://business.rabotka.work${path}`, { headers: { cookie } }));
  }
  afterEach(() => vi.unstubAllEnvs());

  it("moves them for good to their English address, before the session check", async () => {
    const get = await load();
    const res = get("/espace/offres/o1?candidature=a1&vue=tableau");
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://business.rabotka.work/app/jobs/o1?application=a1&view=board");
    expect(get("/carrieres/akieni?alertes=1").headers.get("location")).toBe("https://business.rabotka.work/careers/akieni?alerts=1");
    expect(get("/entretien/tok").headers.get("location")).toBe("https://business.rabotka.work/interview/tok");
    expect(get("/fonctionnalites").headers.get("location")).toBe("https://business.rabotka.work/features");
  });

  it("leaves English addresses and the API alone", async () => {
    const get = await load();
    expect(get("/app/jobs?tab=draft", "rb_rt=x").status).not.toBe(308);
    expect(get("/api/v1/public/careers/x?onglet=1").headers.get("location")).toBeNull();
  });
});
