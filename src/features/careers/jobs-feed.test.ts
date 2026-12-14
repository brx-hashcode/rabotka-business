import { describe, expect, it } from "vitest";

import { JOBS_FEED_FORMATS, jobsFeedUrl } from "./jobs-feed";

describe("jobsFeedUrl", () => {
  it("is the careers page's address with the format", () => {
    expect(jobsFeedUrl("https://business.rabotka.work", "zuafood", "json")).toBe(
      "https://business.rabotka.work/careers/zuafood/jobs.json",
    );
  });

  it("tolerates a trailing slash and an odd slug", () => {
    expect(jobsFeedUrl("http://localhost:3500/", "a b", "csv")).toBe("http://localhost:3500/careers/a%20b/jobs.csv");
  });

  it("offers JSON, YAML and CSV, JSON first", () => {
    expect(JOBS_FEED_FORMATS).toEqual(["json", "yaml", "csv"]);
  });
});
