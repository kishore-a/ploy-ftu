import { z } from "zod";
import { extractUrl, normalizeDomain, scrapeCacheKey } from "@/domain/text";
import { DEFAULT_COLORS, type Source } from "@/lib/schemas";
import type { ScrapeResult } from "@/services/types";
import { mergeBrand } from "../brand";
import { defineTool, ToolError } from "../defineTool";

const CACHE_MS = 24 * 60 * 60 * 1000;
const EXCERPT_FOR_MODEL = 1500;

export const researchWebsite = defineTool({
  name: "researchWebsite",
  description:
    "Read the user's website: brand colours, logo, fonts, products and business signals. Saves their brand guidelines. Call once, as soon as the user gives a website.",
  inputSchema: z.object({ url: z.string().describe("The website URL or domain the user gave") }),
  timeoutMs: 45_000,
  async run({ url }, ctx) {
    const absolute = extractUrl(url);
    if (!absolute) throw new ToolError("invalid", "That doesn't look like a website address.");
    const domain = normalizeDomain(absolute);
    const cacheKey = scrapeCacheKey(absolute);

    let scrape = (await ctx.repos.scrapeCache.get(cacheKey, CACHE_MS)) as ScrapeResult | null;
    const cached = Boolean(scrape);
    try {
      if (!scrape) {
        scrape = await ctx.services.research.scrape(absolute, { timeoutMs: 35_000 });
        await ctx.repos.scrapeCache.put(cacheKey, scrape);
      }
    } catch (err) {
      await ctx.repos.events.track({ workspaceId: ctx.workspaceId, name: "research.done", props: { ok: false, domain } });
      throw err;
    }

    const foundColors = scrape.branding.colors.primary !== DEFAULT_COLORS.primary;
    const sources: Record<string, Source> = { businessName: "scraped", colors: foundColors ? "scraped" : "inferred" };
    if (scrape.branding.logoUrl) sources.logo = "scraped";
    if (scrape.branding.fonts.heading) sources.fonts = "scraped";
    if (scrape.products.length) sources.products = "scraped";
    if (scrape.oneLiner) sources.oneLiner = "scraped";

    const existing = await ctx.repos.brands.get(ctx.workspaceId);
    await ctx.repos.brands.upsert(
      ctx.workspaceId,
      mergeBrand(
        existing,
        {
          businessName: scrape.businessName,
          logoUrl: scrape.branding.logoUrl,
          colors: scrape.branding.colors,
          fonts: scrape.branding.fonts,
          products: scrape.products,
          oneLiner: scrape.oneLiner || undefined,
          contact: scrape.contact,
        },
        sources,
      ),
    );
    await ctx.repos.workspaces.update(ctx.workspaceId, { input: absolute });
    await ctx.repos.events.track({ workspaceId: ctx.workspaceId, name: "research.done", props: { ok: true, cached, domain } });

    return {
      url: absolute,
      cached,
      businessName: scrape.businessName,
      oneLiner: scrape.oneLiner,
      productCount: scrape.products.length,
      sampleProducts: scrape.products.slice(0, 3).map((p) => ({ name: p.name, price: p.price, hasPhoto: Boolean(p.imageUrl) })),
      signals: scrape.signals,
      brand: {
        primaryColor: scrape.branding.colors.primary,
        colorsFound: foundColors,
        hasLogo: Boolean(scrape.branding.logoUrl),
        fonts: scrape.branding.fonts,
      },
      hasHeroImage: Boolean(scrape.heroImageUrl),
      contact: scrape.contact,
      excerpt: scrape.markdownExcerpt.slice(0, EXCERPT_FOR_MODEL),
    };
  },
});
