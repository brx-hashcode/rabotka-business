/**
 * The site's French addresses, before 2026-12-09, and their English ones.
 *
 * E-mails, bookmarks, search engines and stored notifications still carry
 * `/espace/offres/:id?candidature=…`, `/carrieres/:slug`, `/entretien/:token`…
 * `src/proxy.ts` answers each with one permanent redirect to the address it
 * has now, path, parameter names and values at once. Content slugs (an
 * article, a careers page, an offer's reference) are kept as they are.
 */

/** `/espace/<segment>` → `/app/<segment>`. */
const SPACE: Record<string, string> = {
  abonnement: "subscription",
  "analyse-cv": "cv-screening",
  "tri-cv": "cv-screening",
  candidats: "candidates",
  candidatures: "applications",
  discussions: "messages",
  entretiens: "interviews",
  equipe: "team",
  factures: "invoices",
  missions: "missions",
  offres: "jobs",
  organisation: "organization",
  "page-carrieres": "careers-page",
  payer: "pay",
  recherche: "search",
  reclamations: "claims",
  vivier: "talent-pool",
};

/** Public pages: the first segment only, the rest is content. */
const PUBLIC: Record<string, string> = {
  fonctionnalites: "features",
  ressources: "resources",
  "logiciel-de-recrutement": "recruitment-software",
  "a-propos": "about",
  visio: "video",
};

/** Parameter names, everywhere. */
const PARAMS: Record<string, string> = {
  onglet: "tab",
  vue: "view",
  tri: "sort",
  periode: "period",
  publiee: "published",
  etape: "step",
  "non-lues": "unread",
  "compte-rendu": "report",
  candidature: "application",
  offre: "job",
  entretien: "interview",
  alertes: "alerts",
};

/** Values of a parameter, by its English name. */
const VALUES: Record<string, Record<string, string>> = {
  tab: { formule: "plan", passes: "past", "a-venir": "upcoming" },
  view: { liste: "list", tableau: "board", calendrier: "calendar" },
  // The interviews calendar's span, or what a subscription notice is about.
  period: { mois: "month", semaine: "week", formules: "plans", actuelle: "current" },
  // Where a candidate came from (job alert e-mails sent `?source=alerte`).
  source: { alerte: "alert", carrieres: "careers", cooptation: "referral" },
};

/** The space's action words; any other segment (an id) is kept. */
const WORDS: Record<string, string> = { nouvelle: "new", nouveau: "new", modifier: "edit" };
const word = (s: string) => WORDS[s] ?? s;

/** `/carrieres/alertes/<action>`. */
const ALERT_ACTIONS: Record<string, string> = { arreter: "stop", confirmer: "confirm" };

function englishSpace(rest: string[]): string[] {
  const [first, ...more] = rest;
  if (first === undefined) return [];
  const root = SPACE[first] ?? first;
  if (root === "interviews" && more[0] === "visio") return [root, "video", ...more.slice(1)];
  return [root, ...more.map(word)];
}

function englishCareers(rest: string[]): string[] {
  const [first, second, third, ...more] = rest;
  if (first === "alertes") {
    const action = second === undefined ? undefined : (ALERT_ACTIONS[second] ?? second);
    return ["alerts", ...[action, third, ...more].filter((s) => s !== undefined)];
  }
  if (first === "retrait") return ["withdraw", ...rest.slice(1)];
  if (first === "suivi") return ["status", ...rest.slice(1)];
  // `:slug/:reference/postuler`
  if (third === "postuler") return [first, second, "apply", ...more];
  return rest;
}

function englishInterview(rest: string[]): string[] {
  const [token, second, third, ...more] = rest;
  if (second !== "entrainement") return rest;
  return [token, "practice", ...(third === "paiement" ? ["payment", ...more] : [third, ...more].filter((s) => s !== undefined))];
}

/** The English path of a French one, or the same path. */
export function englishPath(pathname: string): string {
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const rest = englishPath(pathname.slice(3) || "/");
    return rest === "/" ? "/en" : `/en${rest}`;
  }
  const [, root, ...rest] = pathname.split("/");
  let parts: string[] | null = null;
  if (root === "espace") parts = ["app", ...englishSpace(rest)];
  // `/app/abonnement`: the subscription e-mails' link until 2026-12-25.
  else if (root === "app" && rest[0] !== undefined && Object.hasOwn(SPACE, rest[0])) parts = ["app", ...englishSpace(rest)];
  else if (root === "carrieres") parts = ["careers", ...englishCareers(rest)];
  else if (root === "entretien") parts = ["interview", ...englishInterview(rest)];
  else if (root !== undefined && PUBLIC[root]) parts = [PUBLIC[root], ...rest];
  return parts ? `/${parts.join("/")}` : pathname;
}

/** English parameter names and values; the same object when nothing changes. */
export function englishSearch(search: URLSearchParams): URLSearchParams {
  let changed = false;
  const out = new URLSearchParams();
  for (const [key, value] of search) {
    const name = PARAMS[key] ?? key;
    const english = name === "next" ? englishHref(value) : (VALUES[name]?.[value] ?? value);
    if (name !== key || english !== value) changed = true;
    out.append(name, english);
  }
  return changed ? out : search;
}

/**
 * A French address's English one, `null` when it is already English.
 * `/espace/candidatures/:id?offre=` (the e-mails' candidature links) opens
 * the candidature on its offer straight away.
 */
export function englishUrl(pathname: string, search: URLSearchParams): { pathname: string; search: URLSearchParams } | null {
  const path = englishPath(pathname);
  const query = englishSearch(search);
  if (path === pathname && query === search) return null;
  const candidature = /^\/espace\/candidatures\/([^/]+)$/.exec(pathname);
  if (candidature) {
    const rest = new URLSearchParams(query);
    const job = rest.get("job");
    rest.delete("job");
    rest.set("application", decodeURIComponent(candidature[1]));
    return { pathname: job ? `/app/jobs/${encodeURIComponent(job)}` : "/app/applications", search: rest };
  }
  return { pathname: path, search: query };
}

/** A site-relative link (`/espace/offres?onglet=draft`) in English; anything else as it is. */
export function englishHref(href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const hashAt = href.indexOf("#");
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  const beforeHash = hashAt === -1 ? href : href.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const path = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  const query = queryAt === -1 ? "" : beforeHash.slice(queryAt + 1);
  const url = englishUrl(path, new URLSearchParams(query));
  if (!url) return href;
  const search = url.search.toString();
  const withQuery = search ? `${url.pathname}?${search}` : url.pathname;
  return withQuery + hash;
}
