/**
 * Compares Exa query phrasings for competitor discovery. Usage: npm run try:competitor
 */
import { config } from "dotenv";
import Exa from "exa-js";

config({ path: ".env.local", quiet: true });

const business = { name: "Plausible", domain: "plausible.io", oneLiner: "Simple, privacy-friendly, open-source web analytics for businesses of all sizes." };

const QUERIES: Record<string, string> = {
  oneLiner: business.oneLiner,
  alternativeTo: `Top alternative to ${business.name}: ${business.oneLiner}`,
  competitorHomepage: `${business.oneLiner.replace(/\.$/, "")}. Competitor of ${business.name} (${business.domain}). Homepage:`,
};

async function main() {
  const exa = new Exa(process.env.EXA_API_KEY!.trim());
  for (const [label, query] of Object.entries(QUERIES)) {
    const res = await exa.search(query, { type: "auto", category: "company", numResults: 5, excludeDomains: [business.domain] });
    console.log(`\n${label}:`);
    for (const r of res.results) console.log(`  - ${r.title} (${new URL(r.url).hostname})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
