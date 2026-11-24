/**
 * Deterministic fake vendors for local development and tests (no credits spent).
 * Special domains let us rehearse failure paths: blocked.test, slow.test.
 */
import { normalizeDomain } from "@/domain/text";
import { ProviderError, type ScrapeResult, type Services } from "./types";

const FIXTURES: Record<string, Omit<ScrapeResult, "url" | "markdownExcerpt">> = {
  "mayascandles.com": {
    businessName: "Maya's Candles",
    oneLiner: "Hand-poured soy candles in small batches, made for gifting",
    branding: {
      logoUrl: "https://placehold.co/200x80/2b1d14/e8d9c4/png?text=Maya%27s",
      colors: { primary: "#2b1d14", secondary: "#e8d9c4", accent: "#b5651d", background: "#fbf7f2", text: "#2b1d14" },
      fonts: { heading: "Playfair Display", body: "Inter" },
    },
    products: [
      { name: "Amber Woods", price: "$32", imageUrl: "https://placehold.co/800x800/b5651d/ffffff/png?text=Amber+Woods" },
      { name: "Fig & Cedar", price: "$36", imageUrl: "https://placehold.co/800x800/6b4f3a/ffffff/png?text=Fig+%26+Cedar" },
      { name: "Sea Salt Linen", price: "$28" },
    ],
    signals: { hasCart: true, hasPricingTiers: false, hasBookDemo: false, hasAddressOrPhone: false },
  },
  "paysimple.io": {
    businessName: "PaySimple",
    oneLiner: "Invoicing and payments software for freelancers and small agencies",
    branding: {
      colors: { primary: "#4f46e5", background: "#ffffff", text: "#0f172a" },
      fonts: { heading: "Inter", body: "Inter" },
    },
    products: [
      { name: "Starter", price: "$12/mo" },
      { name: "Team", price: "$29/mo" },
    ],
    signals: { hasCart: false, hasPricingTiers: true, hasBookDemo: true, hasAddressOrPhone: false },
  },
};

export function createMockServices(): Services {
  return {
    research: {
      async scrape(url) {
        const domain = normalizeDomain(url);
        if (domain === "blocked.test") throw new ProviderError("blocked", "site blocks automated access");
        if (domain === "slow.test") throw new ProviderError("timeout", "scrape timed out");
        const fixture = FIXTURES[domain] ?? {
          businessName: domain.split(".")[0].replace(/^\w/, (c) => c.toUpperCase()),
          oneLiner: "",
          branding: { colors: { primary: "#1f2937" }, fonts: {} },
          products: [],
          signals: { hasCart: false, hasPricingTiers: false, hasBookDemo: false, hasAddressOrPhone: false },
        };
        return { ...fixture, url, markdownExcerpt: `# ${fixture.businessName}\n${fixture.oneLiner}` };
      },
    },
    competitor: {
      async findCompetitor({ hint }) {
        const name = hint ?? "FreshBooks";
        return {
          name,
          url: `https://www.${name.toLowerCase().replace(/\s+/g, "")}.com`,
          excerpt: `${name}: cloud accounting and invoicing for small businesses. Plans from $19/mo. Time tracking, expenses, payments.`,
        };
      },
    },
    images: {
      async generate({ prompt, aspectRatio }) {
        const size = aspectRatio === "4:5" ? "800x1000" : "800x800";
        const angle = /Creative angle: ([^.]+)/.exec(prompt)?.[1] ?? prompt.slice(0, 24);
        const label = encodeURIComponent(angle.slice(0, 32));
        return { url: `https://placehold.co/${size}/2b1d14/ffffff/png?text=${label}` };
      },
    },
    storage: {
      // No bucket in mock mode: the placeholder URL is already durable.
      async copyFromUrl(srcUrl, path) {
        return { path, publicUrl: srcUrl };
      },
    },
  };
}
