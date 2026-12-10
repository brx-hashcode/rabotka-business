// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EMBED_HEIGHT_MESSAGE, EMBED_SCROLL_MESSAGE } from "./embed";

/** public/embed.js can't import embed.ts: this runs the real file, as a host page would. */
const SOURCE = readFileSync(join(process.cwd(), "public/embed.js"), "utf8");

function run(attrs: Record<string, string>, target = true) {
  document.body.innerHTML = target ? '<div id="rabotka-offres"></div>' : "";
  const script = document.createElement("script");
  script.src = "https://business.rabotka.work/embed.js";
  for (const [k, v] of Object.entries(attrs)) script.setAttribute(k, v);
  document.body.appendChild(script);
  Object.defineProperty(document, "currentScript", { value: script, configurable: true });
  new Function(SOURCE)();
  return document.querySelector("iframe");
}

function post(frame: HTMLIFrameElement, data: unknown, origin = "https://business.rabotka.work") {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source: frame.contentWindow }));
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("public/embed.js", () => {
  it("frames the cards by default, in the element made for them", () => {
    const frame = run({ "data-org": "kamoa" })!;
    expect(frame.src).toBe("https://business.rabotka.work/careers/kamoa?embed=1&theme=light");
    expect(frame.parentElement?.id).toBe("rabotka-offres");
  });

  it("passes every choice of the snippet on", () => {
    const frame = run({ "data-org": "kamoa", "data-layout": "list", "data-header": "1", "data-limit": "6", "data-theme": "dark" })!;
    expect(frame.src).toBe("https://business.rabotka.work/careers/kamoa?embed=1&theme=dark&layout=list&header=1&limit=6");
  });

  it("drops a limit it can't use", () => {
    expect(run({ "data-org": "kamoa", "data-limit": "0" })!.src).not.toContain("limit");
    expect(run({ "data-org": "kamoa", "data-limit": "99" })!.src).not.toContain("limit");
    expect(run({ "data-org": "kamoa", "data-limit": "x" })!.src).not.toContain("limit");
  });

  it("puts nothing on the page without an organisation", () => {
    expect(run({})).toBeNull();
  });

  it("takes the height the list tells, within bounds, and only from it", () => {
    const frame = run({ "data-org": "kamoa" })!;
    post(frame, { type: EMBED_HEIGHT_MESSAGE, height: 812.2 });
    expect(frame.style.height).toBe("813px");
    post(frame, { type: EMBED_HEIGHT_MESSAGE, height: 10 });
    expect(frame.style.height).toBe("80px");
    post(frame, { type: EMBED_HEIGHT_MESSAGE, height: 900 }, "https://evil.test");
    expect(frame.style.height).toBe("80px");
  });

  it("scrolls the page only when the point asked for is out of view", () => {
    const frame = run({ "data-org": "kamoa" })!;
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo as never;
    vi.spyOn(frame, "getBoundingClientRect").mockReturnValue({ top: -500, height: 2000 } as DOMRect);
    post(frame, { type: EMBED_SCROLL_MESSAGE, top: 0 });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.calls[0][0].top).toBe(window.pageYOffset - 500 - 16);

    vi.spyOn(frame, "getBoundingClientRect").mockReturnValue({ top: 100, height: 2000 } as DOMRect);
    post(frame, { type: EMBED_SCROLL_MESSAGE, top: 0 });
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("listens for the messages embed.ts names", () => {
    expect(SOURCE).toContain(`"${EMBED_HEIGHT_MESSAGE}"`);
    expect(SOURCE).toContain(`"${EMBED_SCROLL_MESSAGE}"`);
  });
});
