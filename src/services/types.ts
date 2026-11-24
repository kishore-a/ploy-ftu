/**
 * Vendor-neutral interfaces. Tools depend on these; ./firecrawl.ts, ./exa.ts, ./fal.ts, ./storage.ts
 * and ./mock.ts implement them. Swapping a vendor means writing one new adapter.
 */
import type { Brand, Product } from "@/lib/schemas";

export type ScrapeSignals = { hasCart: boolean; hasPricingTiers: boolean; hasBookDemo: boolean; hasAddressOrPhone: boolean };

export type ScrapeResult = {
  url: string;
  businessName: string;
  oneLiner: string;
  /** Page text for the model, capped at 4000 chars. Untrusted. */
  markdownExcerpt: string;
  branding: { logoUrl?: string; colors: Brand["colors"]; fonts: Brand["fonts"] };
  products: Product[];
  heroImageUrl?: string;
  signals: ScrapeSignals;
  contact?: { phone?: string; email?: string; address?: string };
};

export type Competitor = { name: string; url: string; excerpt: string };

export interface ResearchProvider {
  scrape(url: string, opts?: { timeoutMs?: number }): Promise<ScrapeResult>;
}

export interface CompetitorProvider {
  findCompetitor(q: { businessName: string; oneLiner: string; ownUrl?: string; hint?: string }): Promise<Competitor>;
}

export interface ImageProvider {
  generate(i: { prompt: string; referenceImageUrl?: string; aspectRatio: "1:1" | "4:5" }): Promise<{ url: string }>;
}

export interface StorageProvider {
  /** Downloads srcUrl and stores it durably; returns a public URL that does not expire. */
  copyFromUrl(srcUrl: string, path: string): Promise<{ path: string; publicUrl: string }>;
}

export type Services = {
  research: ResearchProvider;
  competitor: CompetitorProvider;
  images: ImageProvider;
  storage: StorageProvider;
};

export type ProviderErrorCode = "timeout" | "blocked" | "not_found" | "upstream" | "invalid";

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Rejects with a timeout ProviderError if `promise` takes longer than `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProviderError("timeout", `${what} took longer than ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
