import type { Route } from "@/lib/schemas";

/**
 * The routing table: persona + goal → first win, next steps and the upgrade offer.
 * This TS constant seeds the in-memory DB; supabase/migrations/0002_seed_routes.sql mirrors it.
 * In production these rows are edited in the DB, not here.
 */
const offer = (headline: string, cta = "Upgrade to Starter") => ({ headline, cta, price: "$50/mo" });

export const SEED_ROUTES: Route[] = [
  // ---- Online shop ----
  {
    persona: "shop", goalId: "more_sales", goalLabel: "More sales", variant: "a", firstWin: "ads",
    nextSteps: [
      { label: "Launch these ads to ~10k people like your customers", primitive: "Ads" },
      { label: "Connect Shopify to keep products in sync", primitive: "Integrations" },
      { label: "Track sales from each ad", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Launch these 3 ads to ~10k people like your customers"),
  },
  {
    persona: "shop", goalId: "launch_product", goalLabel: "Launch a new product", variant: "a", firstWin: "ads",
    nextSteps: [
      { label: "Run a launch campaign with these ads", primitive: "Ads" },
      { label: "Put the launch page on your own domain", primitive: "Custom domain" },
      { label: "See which ad drives the most launch-day sales", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Run your launch campaign with these ads"),
  },
  {
    persona: "shop", goalId: "get_found", goalLabel: "Get found on Google", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "Put this page on your own domain", primitive: "Custom domain" },
      { label: "Run the weekly SEO audit Ploybook", primitive: "Ploybooks" },
      { label: "Generate a page per product from your catalog", primitive: "PloyDB" },
    ],
    upgradeOffer: offer("Put this page on your own domain so Google can find it"),
  },
  // ---- B2B SaaS ----
  {
    persona: "saas", goalId: "win_competitor", goalLabel: "Win deals from a competitor", variant: "a", firstWin: "comparison",
    nextSteps: [
      { label: "Put this comparison page on your domain", primitive: "Custom domain" },
      { label: "Track signups from this page", primitive: "Analytics" },
      { label: "Send new leads to HubSpot", primitive: "Integrations" },
    ],
    upgradeOffer: offer("Put this comparison page on your own domain"),
  },
  {
    persona: "saas", goalId: "more_signups", goalLabel: "Get more signups", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "A/B test this page's headline", primitive: "Sites" },
      { label: "Track signups from this page", primitive: "Analytics" },
      { label: "Retarget visitors who didn't sign up", primitive: "Ads" },
    ],
    upgradeOffer: offer("Put this signup page on your own domain"),
  },
  {
    persona: "saas", goalId: "get_found", goalLabel: "Get found on Google", variant: "a", firstWin: "comparison",
    nextSteps: [
      { label: "Generate a comparison page for every competitor", primitive: "Ploybooks" },
      { label: "Put these pages on your own domain", primitive: "Custom domain" },
      { label: "Track rankings and signups", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Publish a comparison page for every competitor"),
  },
  // ---- Local business ----
  {
    persona: "local", goalId: "more_bookings", goalLabel: "Get more bookings", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "Connect your own domain", primitive: "Custom domain" },
      { label: "Add online booking (Calendly / Google)", primitive: "Integrations" },
      { label: "See how many visitors call or book", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Connect your own domain so patients find you"),
  },
  {
    persona: "local", goalId: "get_found", goalLabel: "Get found on Google", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "Connect your own domain", primitive: "Custom domain" },
      { label: "Run the local SEO Ploybook", primitive: "Ploybooks" },
      { label: "Track searches that find you", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Connect your own domain so Google can find you"),
  },
  {
    persona: "local", goalId: "look_professional", goalLabel: "Look professional online", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "Connect your own domain", primitive: "Custom domain" },
      { label: "Save your brand guidelines for every page", primitive: "Brand" },
      { label: "Run local ads", primitive: "Ads" },
    ],
    upgradeOffer: offer("Connect your own domain"),
  },
  // ---- Content / data-heavy (routing only in v1) ----
  {
    persona: "content", goalId: "scale_pages", goalLabel: "Publish hundreds of pages", variant: "a", firstWin: "site",
    nextSteps: [
      { label: "Import your list into PloyDB", primitive: "PloyDB" },
      { label: "Generate a page per row", primitive: "Ploybooks" },
      { label: "Track which pages rank", primitive: "Analytics" },
    ],
    upgradeOffer: offer("Generate all your pages from PloyDB"),
  },
];
