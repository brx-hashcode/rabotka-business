/** The formats a business's offers are given in to an integrator. */
export const JOBS_FEED_FORMATS = ["json", "yaml", "csv"] as const;
export type JobsFeedFormat = (typeof JOBS_FEED_FORMATS)[number];

/** « https://business.rabotka.work/careers/zuafood/jobs.json »: on this site, never the API's address. */
export function jobsFeedUrl(origin: string, slug: string, format: JobsFeedFormat): string {
  return `${origin.replace(/\/+$/, "")}/careers/${encodeURIComponent(slug)}/jobs.${format}`;
}
