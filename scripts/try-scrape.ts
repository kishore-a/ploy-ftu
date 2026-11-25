/**
 * Runs the app's Firecrawl adapter against real sites to check what the agent would see.
 * Usage: npm run try:scrape -- example.com another.com
 */
import Firecrawl from "@mendable/firecrawl-js";
import { config } from "dotenv";
import { createFirecrawlResearch, type FirecrawlLike } from "../src/services/firecrawl";

config({ path: ".env.local", quiet: true });

async function main() {
  const key = process.env.FIRECRAWL_API_KEY?.trim();
  if (!key) throw new Error("FIRECRAWL_API_KEY is not set in .env.local");
  const research = createFirecrawlResearch(new Firecrawl({ apiKey: key }) as unknown as FirecrawlLike);

  for (const site of process.argv.slice(2)) {
    const started = Date.now();
    try {
      const r = await research.scrape(`https://${site.replace(/^https?:\/\//, "")}`);
      const s = r.signals;
      console.log(
        `✓ ${site} (${((Date.now() - started) / 1000).toFixed(1)}s) name="${r.businessName}" logo=${Boolean(r.branding.logoUrl)} ` +
          `primary=${r.branding.colors.primary} fonts=${r.branding.fonts.heading ?? "-"}/${r.branding.fonts.body ?? "-"} ` +
          `products=${r.products.length} photos=${r.products.filter((p) => p.imageUrl).length} ` +
          `signals=${["hasCart", "hasPricingTiers", "hasBookDemo", "hasAddressOrPhone"].filter((k) => s[k as keyof typeof s]).join(",") || "-"}\n  "${r.oneLiner}"`,
      );
    } catch (err) {
      console.log(`✗ ${site} (${((Date.now() - started) / 1000).toFixed(1)}s) ${(err as Error).name}: ${(err as Error).message.slice(0, 160)}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
