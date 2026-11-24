import { describe, expect, it, vi } from "vitest";
import { createExaCompetitors } from "./exa";
import { createFalImages } from "./fal";
import { createFirecrawlResearch, toHex } from "./firecrawl";
import { ProviderError } from "./types";

describe("toHex", () => {
  it("normalises hex and rgb colours", () => {
    expect(toHex("#ABC")).toBe("#abc");
    expect(toHex("rgb(43, 29, 20)")).toBe("#2b1d14");
    expect(toHex("rgba(255,255,255,0.5)")).toBe("#ffffff");
    expect(toHex("blue")).toBeUndefined();
    expect(toHex(undefined)).toBeUndefined();
  });
});

describe("firecrawl research", () => {
  const doc = {
    markdown: "x".repeat(10_000),
    branding: {
      brandName: "Maya's Candles",
      logo: "https://maya.com/logo.png",
      colors: { primary: "rgb(43, 29, 20)", background: "#FFFFFF", textPrimary: "#111111", accent: "not-a-colour" },
      fonts: [{ family: "Playfair Display" }, { family: "Inter" }],
      images: { ogImage: "https://maya.com/og.jpg" },
    },
    json: {
      businessName: "Maya's Candles",
      oneLiner: "Hand-poured soy candles",
      products: [{ name: "Amber Woods", price: "$32", imageUrl: "https://maya.com/amber.jpg" }, { name: "Bad", imageUrl: "not a url" }],
      signals: { hasCart: true, hasPricingTiers: false, hasBookDemo: false, hasAddressOrPhone: false },
    },
  };

  it("maps branding and extracted JSON into a ScrapeResult", async () => {
    const client = { scrape: vi.fn().mockResolvedValue(doc) };
    const r = await createFirecrawlResearch(client).scrape("https://maya.com");
    expect(r.businessName).toBe("Maya's Candles");
    expect(r.branding.colors).toEqual({ primary: "#2b1d14", background: "#ffffff", text: "#111111" });
    expect(r.branding.fonts).toEqual({ heading: "Playfair Display", body: "Inter" });
    expect(r.branding.logoUrl).toBe("https://maya.com/logo.png");
    expect(r.products).toEqual([{ name: "Amber Woods", price: "$32", imageUrl: "https://maya.com/amber.jpg" }, { name: "Bad" }]);
    expect(r.heroImageUrl).toBe("https://maya.com/og.jpg");
    expect(r.signals.hasCart).toBe(true);
    expect(r.markdownExcerpt.length).toBe(4000);
  });

  it("asks Firecrawl for markdown, branding and JSON in one call", async () => {
    const client = { scrape: vi.fn().mockResolvedValue(doc) };
    await createFirecrawlResearch(client).scrape("https://maya.com");
    const formats = client.scrape.mock.calls[0][1].formats;
    expect(formats.slice(0, 2)).toEqual(["markdown", "branding"]);
    expect(formats[2].type).toBe("json");
  });

  it("turns a slow scrape into a timeout ProviderError", async () => {
    const client = { scrape: () => new Promise(() => {}) };
    await expect(createFirecrawlResearch(client).scrape("https://slow.com", { timeoutMs: 20 })).rejects.toMatchObject({
      code: "timeout",
    });
  });

  it("maps a 403 into a blocked ProviderError", async () => {
    const client = { scrape: vi.fn().mockRejectedValue(Object.assign(new Error("Forbidden"), { status: 403 })) };
    const err = await createFirecrawlResearch(client).scrape("https://amazon.com").catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.code).toBe("blocked");
  });

  it("falls back to a default primary colour when none is found", async () => {
    const client = { scrape: vi.fn().mockResolvedValue({ markdown: "hi", branding: {}, json: { businessName: "X" } }) };
    const r = await createFirecrawlResearch(client).scrape("https://x.com");
    expect(r.branding.colors.primary).toMatch(/^#/);
    expect(r.businessName).toBe("X");
  });
});

describe("fal images", () => {
  it("uses the edit model with the reference image", async () => {
    const client = { subscribe: vi.fn().mockResolvedValue({ data: { images: [{ url: "https://fal.media/a.png" }] } }) };
    const r = await createFalImages(client, { editModel: "edit-model", textModel: "t2i-model" }).generate({
      prompt: "ad", referenceImageUrl: "https://maya.com/amber.jpg", aspectRatio: "4:5",
    });
    expect(r.url).toBe("https://fal.media/a.png");
    expect(client.subscribe).toHaveBeenCalledWith("edit-model", {
      input: expect.objectContaining({ prompt: "ad", image_urls: ["https://maya.com/amber.jpg"], aspect_ratio: "4:5", num_images: 1 }),
    });
  });

  it("uses text-to-image without a reference", async () => {
    const client = { subscribe: vi.fn().mockResolvedValue({ data: { images: [{ url: "https://fal.media/b.png" }] } }) };
    await createFalImages(client, { editModel: "edit-model", textModel: "t2i-model" }).generate({ prompt: "ad", aspectRatio: "1:1" });
    expect(client.subscribe.mock.calls[0][0]).toBe("t2i-model");
    expect(client.subscribe.mock.calls[0][1].input.image_urls).toBeUndefined();
  });

  it("throws an upstream ProviderError when no image comes back", async () => {
    const client = { subscribe: vi.fn().mockResolvedValue({ data: { images: [] } }) };
    await expect(
      createFalImages(client, { editModel: "e", textModel: "t" }).generate({ prompt: "ad", aspectRatio: "1:1" }),
    ).rejects.toMatchObject({ code: "upstream" });
  });
});

describe("exa competitors", () => {
  it("returns the first company that is not the business itself, with a trimmed excerpt", async () => {
    const client = {
      search: vi.fn().mockResolvedValue({
        results: [
          { title: "PaySimple", url: "https://www.paysimple.io", text: "us" },
          { title: "FreshBooks", url: "https://www.freshbooks.com/", text: "y".repeat(5000) },
        ],
      }),
    };
    const r = await createExaCompetitors(client).findCompetitor({
      businessName: "PaySimple", oneLiner: "Invoicing for freelancers", ownUrl: "https://paysimple.io",
    });
    expect(r).toMatchObject({ name: "FreshBooks", url: "https://www.freshbooks.com/" });
    expect(r.excerpt.length).toBe(3000);
    expect(client.search.mock.calls[0][1]).toMatchObject({ category: "company", excludeDomains: ["paysimple.io"] });
  });

  it("searches by the hint when the user names a competitor", async () => {
    const client = { search: vi.fn().mockResolvedValue({ results: [{ title: "Xero", url: "https://xero.com", text: "t" }] }) };
    await createExaCompetitors(client).findCompetitor({ businessName: "P", oneLiner: "o", hint: "Xero" });
    expect(client.search.mock.calls[0][0]).toContain("Xero");
  });

  it("throws not_found when nothing usable comes back", async () => {
    const client = { search: vi.fn().mockResolvedValue({ results: [] }) };
    await expect(createExaCompetitors(client).findCompetitor({ businessName: "P", oneLiner: "o" })).rejects.toMatchObject({
      code: "not_found",
    });
  });
});
