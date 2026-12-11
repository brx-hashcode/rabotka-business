import type { JobsFeedFormat } from "#/features/careers/jobs-feed";

/** What the backend says about the file that the integrator gets too. */
const PASSED_ON = ["content-type", "content-disposition", "cache-control"];

/**
 * A business's open offers for an integrator, from the backend, under this
 * site's address (`/careers/<slug>/jobs.json`), so the link handed out never
 * names the API. Any site may read it from a browser: it is the same public
 * list as the careers page.
 */
export async function jobsFeedResponse(request: Request, slug: string, format: JobsFeedFormat): Promise<Response> {
  const backend = process.env.BACKEND_URL;
  if (!backend) return new Response("Service indisponible.", { status: 503 });
  // The visitor's address, so the backend's per-address limit counts them.
  const xff = request.headers.get("x-forwarded-for");
  try {
    const res = await fetch(new URL(`/api/v1/public/careers/${encodeURIComponent(slug)}/jobs.${format}`, backend), {
      headers: xff ? { "x-forwarded-for": xff } : {},
      cache: "no-store",
    });
    const headers = new Headers({ "access-control-allow-origin": "*" });
    for (const name of PASSED_ON) {
      const value = res.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return new Response("Service indisponible.", { status: 503 });
  }
}
