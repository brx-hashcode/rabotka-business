import { describe, expect, it } from "vitest";

import { embedHeader, embedLayout, embedLimit, embedOptions, embedPath, embedSnippet, embedTheme, isEmbed } from "./embed";

describe("embed", () => {
  it("is light unless the snippet asks for dark", () => {
    expect(embedTheme(undefined)).toBe("light");
    expect(embedTheme("dark")).toBe("dark");
    expect(embedTheme(["dark", "light"])).toBe("light");
    expect(embedTheme("blue")).toBe("light");
  });

  it("is cards unless the snippet asks for a list", () => {
    expect(embedLayout(undefined)).toBe("grid");
    expect(embedLayout("list")).toBe("list");
    expect(embedLayout("table")).toBe("grid");
  });

  it("shows the company only when asked exactly", () => {
    expect(embedHeader("1")).toBe(true);
    expect(embedHeader("true")).toBe(false);
    expect(embedHeader(undefined)).toBe(false);
  });

  it("limits to a whole number from 1 to 50, else shows all", () => {
    expect(embedLimit("12")).toBe(12);
    expect(embedLimit("50")).toBe(50);
    expect(embedLimit("0")).toBeNull();
    expect(embedLimit("51")).toBeNull();
    expect(embedLimit("abc")).toBeNull();
    expect(embedLimit("3.5")).toBeNull();
    expect(embedLimit(["3"])).toBeNull();
  });

  it("reads every choice from the address", () => {
    expect(embedOptions({ embed: "1", theme: "dark", layout: "list", header: "1", limit: "6" })).toEqual({
      theme: "dark",
      layout: "list",
      header: true,
      limit: 6,
    });
    expect(embedOptions({ embed: "1" })).toEqual({ theme: "light", layout: "grid", header: false, limit: null });
  });

  it("is only the list when asked exactly", () => {
    expect(isEmbed("1")).toBe(true);
    expect(isEmbed(undefined)).toBe(false);
    expect(isEmbed("true")).toBe(false);
  });

  it("gives the script and where the list goes", () => {
    expect(embedSnippet("https://business.rabotka.work", "kamoa")).toBe(
      '<div id="rabotka-offres"></div>\n<script src="https://business.rabotka.work/embed.js" data-org="kamoa" async></script>',
    );
  });

  it("writes only the choices that differ from the default", () => {
    expect(embedSnippet("https://business.rabotka.work", "kamoa", { layout: "grid", theme: "light", header: false })).toBe(
      embedSnippet("https://business.rabotka.work", "kamoa"),
    );
    expect(embedSnippet("https://b.test", "kamoa", { layout: "list", header: true, theme: "dark", limit: 6 })).toBe(
      '<div id="rabotka-offres"></div>\n<script src="https://b.test/embed.js" data-org="kamoa" data-layout="list" data-header="1" data-theme="dark" data-limit="6" async></script>',
    );
  });

  it("frames the same page as the script", () => {
    expect(embedPath("kamoa")).toBe("/careers/kamoa?embed=1&theme=light");
    expect(embedPath("kamoa", { theme: "dark", layout: "list", header: true })).toBe(
      "/careers/kamoa?embed=1&theme=dark&layout=list&header=1",
    );
  });
});
