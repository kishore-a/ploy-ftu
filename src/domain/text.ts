/**
 * Small, pure text helpers used by the agent and the data layer.
 */

// Optional scheme, one or more dot-separated labels, a 2–24 letter TLD, optional path.
const URL_PATTERN = /(?:^|[\s(])((?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?:\/[^\s,)]*)?)/i;

/** Finds the first website mentioned in free text and returns it as an absolute https URL. */
export function extractUrl(text: string): string | null {
  const match = URL_PATTERN.exec(text.trim());
  if (!match) return null;
  const raw = match[1].replace(/[.,;:!?]+$/, "");
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/** "https://WWW.Maya.com/shop" → "maya.com". Used as the scrape-cache key. */
export function normalizeDomain(url: string): string {
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, "");
}

/** "Maya's Candles!" → "mayas-candles". */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "site";
}

/**
 * Cache key for scrape results: host + path (lowercased, no trailing slash, no query).
 * Path matters on shared platforms — etsy.com/shop/A and etsy.com/shop/B are different businesses.
 */
export function scrapeCacheKey(url: string): string {
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const u = new URL(withScheme);
  const path = u.pathname.toLowerCase().replace(/\/+$/, "");
  return `${normalizeDomain(withScheme)}${path}`;
}
