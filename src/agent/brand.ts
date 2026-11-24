import { DEFAULT_COLORS, type Brand, type Source } from "@/lib/schemas";

/**
 * Merges new facts into a brand, recording where each fact came from.
 * Existing `scraped` sources are never downgraded by a later guess.
 */
export function mergeBrand(existing: Brand | null, patch: Partial<Omit<Brand, "sources">>, sources: Record<string, Source>): Brand {
  const base: Brand = existing ?? {
    businessName: patch.businessName ?? "Your business",
    colors: DEFAULT_COLORS,
    fonts: {},
    products: [],
    sources: { colors: "inferred" },
  };
  const merged: Brand = { ...base, sources: { ...base.sources } };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    (merged as Record<string, unknown>)[key] = value;
  }
  for (const [field, source] of Object.entries(sources)) {
    if (merged.sources[field] === "scraped" && source === "inferred") continue;
    merged.sources[field] = source;
  }
  return merged;
}
