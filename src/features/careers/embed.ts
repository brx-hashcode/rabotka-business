/**
 * « Intégrer à votre site »: public/embed.js puts a business's careers page,
 * as its offers alone (`?embed=1`), in an iframe on the business's own site.
 * Kept in step with public/embed.js, which can't import this.
 */

/** What the list posts to the host page as its height changes. */
export const EMBED_HEIGHT_MESSAGE = "rabotka-careers-height";
/** What the list posts for the host page to bring a point of it into view (`top`, px from its top). */
export const EMBED_SCROLL_MESSAGE = "rabotka-careers-scroll";

export type EmbedTheme = "light" | "dark";
/** Cards with a photo (the default), or one row per offer. */
export type EmbedLayout = "grid" | "list";

export type EmbedOptions = {
  theme: EmbedTheme;
  layout: EmbedLayout;
  /** The company's cover, logo and name above the offers. */
  header: boolean;
  /** Offers shown before « Voir toutes les offres »; null: all of them. */
  limit: number | null;
};

export const MAX_EMBED_LIMIT = 50;

type Param = string | string[] | undefined;

/** `?theme=` from the snippet's `data-theme`: light unless it says dark. */
export function embedTheme(param: Param): EmbedTheme {
  return param === "dark" ? "dark" : "light";
}

/** `?layout=` from `data-layout`: cards unless it says list. */
export function embedLayout(param: Param): EmbedLayout {
  return param === "list" ? "list" : "grid";
}

/** `?header=` from `data-header`: only when it says 1. */
export function embedHeader(param: Param): boolean {
  return param === "1";
}

/** `?limit=` from `data-limit`: a whole number from 1 to 50, else no limit. */
export function embedLimit(param: Param): number | null {
  if (typeof param !== "string" || !/^\d+$/.test(param)) return null;
  const n = Number(param);
  return n >= 1 && n <= MAX_EMBED_LIMIT ? n : null;
}

/** Whether `?embed=` asks for the list. */
export function isEmbed(param: Param): boolean {
  return param === "1";
}

export function embedOptions(query: Record<string, Param>): EmbedOptions {
  return {
    theme: embedTheme(query.theme),
    layout: embedLayout(query.layout),
    header: embedHeader(query.header),
    limit: embedLimit(query.limit),
  };
}

/** The page the snippet frames, for the editor's preview. */
export function embedPath(slug: string, o: Partial<EmbedOptions> = {}): string {
  const q = new URLSearchParams({ embed: "1", theme: o.theme ?? "light" });
  if (o.layout === "list") q.set("layout", "list");
  if (o.header) q.set("header", "1");
  if (o.limit) q.set("limit", String(o.limit));
  return `/careers/${encodeURIComponent(slug)}?${q}`;
}

/** The code a business pastes into its site; only the choices that differ from the default. */
export function embedSnippet(origin: string, slug: string, o: Partial<EmbedOptions> = {}): string {
  const attrs = [`data-org="${slug}"`];
  if (o.layout === "list") attrs.push(`data-layout="list"`);
  if (o.header) attrs.push(`data-header="1"`);
  if (o.theme === "dark") attrs.push(`data-theme="dark"`);
  if (o.limit) attrs.push(`data-limit="${o.limit}"`);
  return `<div id="rabotka-offres"></div>\n<script src="${origin}/embed.js" ${attrs.join(" ")} async></script>`;
}
