/**
 * « Intégrer à votre site »: public/embed.js puts a business's careers page,
 * as a light list (`?embed=1`), in an iframe on the business's own site. Kept
 * in step with public/embed.js, which can't import this.
 */

/** What the list posts to the host page as its height changes. */
export const EMBED_HEIGHT_MESSAGE = "rabotka-careers-height";

export type EmbedTheme = "light" | "dark";

/** `?theme=` from the snippet's `data-theme`: light unless it says dark. */
export function embedTheme(param: string | string[] | undefined): EmbedTheme {
  return param === "dark" ? "dark" : "light";
}

/** Whether `?embed=` asks for the list. */
export function isEmbed(param: string | string[] | undefined): boolean {
  return param === "1";
}

/** The code a business pastes into its site. */
export function embedSnippet(origin: string, slug: string): string {
  return `<div id="rabotka-offres"></div>\n<script src="${origin}/embed.js" data-org="${slug}" async></script>`;
}
