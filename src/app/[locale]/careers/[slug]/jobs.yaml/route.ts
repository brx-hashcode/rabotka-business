import { jobsFeedResponse } from "#/lib/api/jobs-feed-server";

/** The business's open offers for an integrator, in YAML. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return jobsFeedResponse(request, slug, "yaml");
}
