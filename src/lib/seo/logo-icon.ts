import { siteOrigin } from "./site";

/**
 * A page about one business shows its logo in the browser tab, not Rabotka's.
 * A redirect to the logo itself rather than a redrawn image: any format the
 * business uploaded works. No logo (or the page gone): Rabotka's icon.
 */
export async function logoIcon(logoUrl: string | null | undefined): Promise<Response> {
  if (logoUrl && /^https?:\/\//.test(logoUrl)) return Response.redirect(logoUrl, 302);
  const { origin } = await siteOrigin();
  return Response.redirect(new URL("/icon.png", origin), 302);
}
