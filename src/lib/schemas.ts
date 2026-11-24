/**
 * Shared zod schemas. One definition is used for tool inputs/outputs, database writes and UI props,
 * so a change here is checked everywhere by TypeScript.
 */
import { z } from "zod";

export const Persona = z.enum(["shop", "saas", "local", "content"]);
export type Persona = z.infer<typeof Persona>;

/** Where a brand fact came from: read off their site, guessed by the agent, or told to us by the user. */
export const Source = z.enum(["scraped", "inferred", "asked"]);
export type Source = z.infer<typeof Source>;

const hex = z.string().regex(/^#[0-9a-f]{3,8}$/i, "hex colour");

export const Product = z.object({
  name: z.string().min(1).max(120),
  price: z.string().max(40).optional(),
  imageUrl: z.string().url().optional(),
  url: z.string().url().optional(),
});
export type Product = z.infer<typeof Product>;

export const Brand = z.object({
  businessName: z.string().min(1).max(120),
  logoUrl: z.string().url().optional(),
  colors: z.object({
    primary: hex,
    secondary: hex.optional(),
    accent: hex.optional(),
    background: hex.optional(),
    text: hex.optional(),
  }),
  fonts: z.object({ heading: z.string().max(60).optional(), body: z.string().max(60).optional() }),
  tone: z.string().max(200).optional(),
  tagline: z.string().max(200).optional(),
  oneLiner: z.string().max(300).optional(),
  audience: z.string().max(200).optional(),
  products: z.array(Product).max(12),
  contact: z
    .object({ phone: z.string().max(40).optional(), email: z.string().max(120).optional(), address: z.string().max(200).optional() })
    .optional(),
  /** field name → where it came from (e.g. { colors: "scraped", audience: "inferred" }) */
  sources: z.record(z.string(), Source),
});
export type Brand = z.infer<typeof Brand>;

export const DEFAULT_COLORS: Brand["colors"] = { primary: "#1f2937", background: "#ffffff", text: "#111827" };

// ---------- Pages ----------

const short = z.string().min(1).max(160);
const body = z.string().min(1).max(600);

export const PageSection = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hero"), headline: short, subheadline: body, ctaLabel: z.string().min(1).max(40), imageUrl: z.string().url().optional() }),
  z.object({ type: z.literal("features"), title: short, items: z.array(z.object({ title: short, body })).min(1).max(6) }),
  z.object({
    type: z.literal("comparison"),
    competitor: short,
    // Rendered as a link on a page we host: https only (zod .url() alone accepts javascript: and data:).
    competitorUrl: z.string().url().startsWith("https://").optional(),
    rows: z.array(z.object({ feature: short, us: short, them: short })).min(2).max(10),
    sourceNote: short,
  }),
  z.object({ type: z.literal("gallery"), title: short.optional(), imageUrls: z.array(z.string().url()).min(1).max(6) }),
  z.object({
    type: z.literal("contact"),
    phone: z.string().max(40).optional(),
    email: z.string().max(120).optional(),
    address: z.string().max(200).optional(),
    hours: z.string().max(200).optional(),
  }),
  z.object({ type: z.literal("cta"), headline: short, buttonLabel: z.string().min(1).max(40) }),
]);
export type PageSection = z.infer<typeof PageSection>;

export const PageContent = z.object({ sections: z.array(PageSection).min(1).max(8) });
export type PageContent = z.infer<typeof PageContent>;

export const PageKind = z.enum(["site", "landing", "comparison"]);
export type PageKind = z.infer<typeof PageKind>;

// ---------- Routing ----------

export const FirstWin = z.enum(["ads", "comparison", "site"]);
export type FirstWin = z.infer<typeof FirstWin>;

export const Primitive = z.enum(["Brand", "Ads", "Sites", "Custom domain", "Integrations", "Analytics", "Ploybooks", "PloyDB"]);
export type Primitive = z.infer<typeof Primitive>;

export const Route = z.object({
  persona: Persona,
  goalId: z.string().min(1),
  goalLabel: z.string().min(1),
  variant: z.string().min(1),
  firstWin: FirstWin,
  nextSteps: z.array(z.object({ label: z.string(), primitive: Primitive })).min(1).max(5),
  upgradeOffer: z.object({ headline: z.string(), cta: z.string(), price: z.string() }),
});
export type Route = z.infer<typeof Route>;

/** Which page kind each first win produces. */
export const PAGE_KIND_FOR: Record<FirstWin, PageKind> = { ads: "landing", comparison: "comparison", site: "site" };
