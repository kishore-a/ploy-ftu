/**
 * Firecrawl adapter: one scrape call returns page markdown, the brand profile (logo, colours, fonts)
 * and a JSON extraction (products, business signals) that the agent uses to infer the persona.
 */
import { z } from "zod";
import { DEFAULT_COLORS, type Brand, type Product } from "@/lib/schemas";
import { ProviderError, withTimeout, type ResearchProvider, type ScrapeResult } from "./types";

/** Minimal surface of the Firecrawl SDK we use (lets tests pass a fake). */
export type FirecrawlLike = { scrape(url: string, options: Record<string, unknown>): Promise<unknown> };

/** The parts of a Firecrawl Document we read. Everything is optional: vendor output is untrusted. */
type FirecrawlDoc = {
  markdown?: string;
  branding?: {
    brandName?: string;
    logo?: string | null;
    fonts?: Array<{ family?: string }>;
    colors?: Record<string, string | undefined>;
    images?: { logo?: string | null; ogImage?: string | null };
  };
  json?: {
    businessName?: string;
    oneLiner?: string;
    products?: unknown;
    signals?: Partial<Record<"hasCart" | "hasPricingTiers" | "hasBookDemo" | "hasAddressOrPhone", unknown>>;
    contact?: { phone?: unknown; email?: unknown; address?: unknown };
  };
};

const EXCERPT_CHARS = 4000;
const DEFAULT_TIMEOUT_MS = 35_000;
/** Let Firecrawl serve its own cached copy up to 2 days old: repeat scrapes of a site come back much faster. */
const FIRECRAWL_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

const Extraction = z.object({
  businessName: z.string().describe("The business or brand name"),
  oneLiner: z.string().describe("One sentence: what they sell and to whom"),
  products: z
    .array(z.object({ name: z.string(), price: z.string().optional(), imageUrl: z.string().optional(), url: z.string().optional() }))
    .max(8)
    .describe("Up to 8 products or plans shown on the page, with absolute image URLs"),
  signals: z.object({
    hasCart: z.boolean().describe("Has an add-to-cart / shop / checkout"),
    hasPricingTiers: z.boolean().describe("Shows software pricing plans or tiers"),
    hasBookDemo: z.boolean().describe("Has 'book a demo' / 'start free trial' / 'sign up'"),
    hasAddressOrPhone: z.boolean().describe("Shows a street address, opening hours or phone number"),
  }),
  contact: z.object({ phone: z.string().optional(), email: z.string().optional(), address: z.string().optional() }).optional(),
});
const EXTRACTION_JSON_SCHEMA = z.toJSONSchema(Extraction);

/** "#ABC" → "#abc", "rgb(43, 29, 20)" → "#2b1d14"; anything else → undefined. */
export function toHex(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(v)) return v;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(v);
  if (!rgb) return undefined;
  return `#${rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
}

const isUrl = (v: unknown): v is string => typeof v === "string" && /^https?:\/\/\S+$/.test(v);

function mapColors(c: Record<string, string | undefined> | undefined): Brand["colors"] {
  const colors: Brand["colors"] = { primary: toHex(c?.primary) ?? DEFAULT_COLORS.primary };
  const secondary = toHex(c?.secondary);
  const accent = toHex(c?.accent);
  const background = toHex(c?.background);
  const text = toHex(c?.textPrimary);
  if (secondary) colors.secondary = secondary;
  if (accent) colors.accent = accent;
  if (background) colors.background = background;
  if (text) colors.text = text;
  return colors;
}

function mapProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object" && typeof p.name === "string" && p.name.length > 0)
    .slice(0, 8)
    .map((p) => {
      const product: Product = { name: String(p.name).slice(0, 120) };
      if (typeof p.price === "string" && p.price) product.price = p.price.slice(0, 40);
      if (isUrl(p.imageUrl)) product.imageUrl = p.imageUrl;
      if (isUrl(p.url)) product.url = p.url;
      return product;
    });
}

function classifyError(err: unknown): ProviderError {
  if (err instanceof ProviderError) return err;
  const status = (err as { status?: number })?.status;
  const message = err instanceof Error ? err.message : String(err);
  if (status === 403 || status === 401 || /block|forbidden|captcha/i.test(message)) return new ProviderError("blocked", message);
  if (status === 404) return new ProviderError("not_found", message);
  if (status === 408 || /timeout|timed out/i.test(message)) return new ProviderError("timeout", message);
  return new ProviderError("upstream", message);
}

export function createFirecrawlResearch(client: FirecrawlLike): ResearchProvider {
  return {
    async scrape(url, opts) {
      const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
      let doc: FirecrawlDoc;
      try {
        doc = (await withTimeout(
          client.scrape(url, {
            formats: ["markdown", "branding", { type: "json", schema: EXTRACTION_JSON_SCHEMA }],
            onlyMainContent: false,
            maxAge: FIRECRAWL_MAX_AGE_MS,
            timeout: timeoutMs,
          }),
          timeoutMs,
          `scraping ${url}`,
        )) as FirecrawlDoc;
      } catch (err) {
        throw classifyError(err);
      }

      const branding = doc.branding ?? {};
      const json = doc.json ?? {};
      const fonts = (branding.fonts ?? []).map((f) => f.family).filter((f): f is string => Boolean(f));
      const businessName = String(json.businessName || branding.brandName || new URL(url).hostname).slice(0, 120);

      const result: ScrapeResult = {
        url,
        businessName,
        oneLiner: String(json.oneLiner ?? "").slice(0, 300),
        markdownExcerpt: String(doc.markdown ?? "").slice(0, EXCERPT_CHARS),
        branding: {
          colors: mapColors(branding.colors),
          fonts: { heading: fonts[0], body: fonts[1] ?? fonts[0] },
          ...(isUrl(branding.logo) ? { logoUrl: branding.logo } : isUrl(branding.images?.logo) ? { logoUrl: branding.images.logo } : {}),
        },
        products: mapProducts(json.products),
        signals: {
          hasCart: Boolean(json.signals?.hasCart),
          hasPricingTiers: Boolean(json.signals?.hasPricingTiers),
          hasBookDemo: Boolean(json.signals?.hasBookDemo),
          hasAddressOrPhone: Boolean(json.signals?.hasAddressOrPhone),
        },
      };
      if (isUrl(branding.images?.ogImage)) result.heroImageUrl = branding.images.ogImage;
      if (json.contact && typeof json.contact === "object") {
        const { phone, email, address } = json.contact;
        result.contact = {
          ...(typeof phone === "string" ? { phone: phone.slice(0, 40) } : {}),
          ...(typeof email === "string" ? { email: email.slice(0, 120) } : {}),
          ...(typeof address === "string" ? { address: address.slice(0, 200) } : {}),
        };
      }
      return result;
    },
  };
}
