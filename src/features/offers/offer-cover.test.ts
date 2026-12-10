import { describe, expect, it, vi } from "vitest";

vi.mock("#/lib/api/offer-controller", () => ({ uploadOfferCover: vi.fn(), removeOfferCover: vi.fn() }));

import { saveOfferCover } from "./offer-cover";

const api = () => ({
  upload: vi.fn().mockResolvedValue({ id: "o1", coverUrl: "https://cdn/new.jpg" }),
  remove: vi.fn().mockResolvedValue({ id: "o1", coverUrl: null }),
});
const file = new File(["x"], "photo.png", { type: "image/png" });

describe("saveOfferCover", () => {
  it("sends a picked file, replacing any photo", async () => {
    const a = api();
    await expect(saveOfferCover("o1", "https://cdn/old.jpg", { file, url: "blob:x" }, a)).resolves.toBe("https://cdn/new.jpg");
    expect(a.upload).toHaveBeenCalledWith("o1", file);
    expect(a.remove).not.toHaveBeenCalled();
  });

  it("removes the photo the business took away", async () => {
    const a = api();
    await expect(saveOfferCover("o1", "https://cdn/old.jpg", { file: null, url: null }, a)).resolves.toBeNull();
    expect(a.remove).toHaveBeenCalledWith("o1");
  });

  it("sends nothing when nothing changed", async () => {
    const a = api();
    await expect(saveOfferCover("o1", "https://cdn/old.jpg", { file: null, url: "https://cdn/old.jpg" }, a)).resolves.toBeUndefined();
    await expect(saveOfferCover("o1", null, { file: null, url: null }, a)).resolves.toBeUndefined();
    expect(a.upload).not.toHaveBeenCalled();
    expect(a.remove).not.toHaveBeenCalled();
  });
});
