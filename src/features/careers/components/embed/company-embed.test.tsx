// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { MESSAGES } from "#/i18n/messages";
import type { CareersCompany, CareersOfferSummary } from "#/lib/api/careers-controller";

const api = vi.hoisted(() => ({ company: vi.fn(), offer: vi.fn() }));
vi.mock("#/lib/api/careers-controller", () => ({ getCareersCompany: api.company, getCareersOffer: api.offer }));

import { EMBED_SCROLL_MESSAGE, type EmbedOptions } from "../../embed";
import { CompanyEmbed } from "./company-embed";

const copy = MESSAGES.fr.careers.embed;
const company: CareersCompany = {
  slug: "kamoa",
  name: "KAMOA",
  logoUrl: null,
  categoryLabel: "Startup",
  city: "Brazzaville",
  website: null,
  description: null,
  indexable: true,
  coverUrl: null,
};
const offer = (i: number, over: Partial<CareersOfferSummary> = {}): CareersOfferSummary => ({
  reference: `RBT-${i}`,
  title: `Poste ${i}`,
  employmentType: i % 2 ? "CDI" : "CDD",
  closesAt: null,
  publishedAt: "2026-12-01T00:00:00Z",
  isRemote: false,
  city: i % 2 ? "Brazzaville" : "Kinshasa",
  countryName: null,
  quantity: 1,
  ...over,
});
const OPTIONS: EmbedOptions = { theme: "light", layout: "grid", header: false, limit: null };

function show(offers: CareersOfferSummary[], options: Partial<EmbedOptions> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  return render(
    <NextIntlClientProvider locale="fr" messages={MESSAGES.fr}>
      <QueryClientProvider client={client}>
        <CompanyEmbed slug="kamoa" initial={{ company, offers }} options={{ ...OPTIONS, ...options }} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as never;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CompanyEmbed", () => {
  it("shows no search for a short list", () => {
    show([1, 2, 3, 4, 5].map((i) => offer(i)));
    expect(screen.queryByRole("search")).toBeNull();
    expect(screen.getAllByRole("link", { name: /Poste/ })).toHaveLength(5);
  });

  it("searches a long list, and says when nothing matches", () => {
    show([1, 2, 3, 4, 5, 6].map((i) => offer(i, i === 4 ? { title: "Développeur" } : {})));
    fireEvent.change(screen.getByPlaceholderText(copy.search), { target: { value: "developpeur" } });
    expect(screen.getAllByRole("link", { name: /Développeur|Poste/ })).toHaveLength(1);

    fireEvent.change(screen.getByPlaceholderText(copy.search), { target: { value: "astronaute" } });
    expect(screen.getByText(copy.noMatch)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.clear }));
    expect(screen.getAllByRole("link", { name: /Poste|Développeur/ })).toHaveLength(6);
  });

  it("shows the first offers, then all of them on request", () => {
    show([1, 2, 3, 4].map((i) => offer(i)), { limit: 2 });
    expect(screen.getAllByRole("link", { name: /Poste/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Voir les 4 offres" }));
    expect(screen.getAllByRole("link", { name: /Poste/ })).toHaveLength(4);
  });

  it("opens an offer in place, asks the page to scroll to it, and goes back on Escape", async () => {
    api.offer.mockResolvedValue({ company, offer: { ...offer(1), description: "Le poste en détail.", questions: [] } });
    const parent = { postMessage: vi.fn() };
    vi.spyOn(window, "parent", "get").mockReturnValue(parent as never);
    show([offer(1), offer(2)]);

    fireEvent.click(screen.getByRole("link", { name: /Poste 1/ }));
    await screen.findByText("Le poste en détail.");
    expect(screen.getByRole("heading", { name: "Poste 1" })).toBe(document.activeElement);
    expect(screen.getByRole("link", { name: new RegExp(copy.apply) }).getAttribute("href")).toBe(
      "/careers/kamoa/RBT-1/apply?source=site",
    );
    expect(parent.postMessage).toHaveBeenCalledWith({ type: EMBED_SCROLL_MESSAGE, slug: "kamoa", top: 0 }, "*");

    act(() => void fireEvent.keyDown(window, { key: "Escape" }));
    await waitFor(() => expect(screen.queryByText("Le poste en détail.")).toBeNull());
  });

  it("leaves a modified click to the browser: the offer's page in a new tab", () => {
    show([offer(1)]);
    const link = screen.getByRole("link", { name: /Poste 1/ });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("href")).toBe("/careers/kamoa/RBT-1?source=site");
    expect(fireEvent.click(link, { metaKey: true })).toBe(true);
    expect(api.offer).not.toHaveBeenCalled();
  });
});
