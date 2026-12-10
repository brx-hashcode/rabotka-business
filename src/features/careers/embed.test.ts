import { describe, expect, it } from "vitest";

import { embedSnippet, embedTheme, isEmbed } from "./embed";

describe("embed", () => {
  it("is light unless the snippet asks for dark", () => {
    expect(embedTheme(undefined)).toBe("light");
    expect(embedTheme("dark")).toBe("dark");
    expect(embedTheme(["dark", "light"])).toBe("light");
    expect(embedTheme("blue")).toBe("light");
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
});
