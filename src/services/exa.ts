/**
 * Exa adapter: finds a real competitor's homepage and returns its public text in the same call,
 * so the comparison page is written from facts, not invented.
 */
import { normalizeDomain } from "@/domain/text";
import { ProviderError, withTimeout, type CompetitorProvider } from "./types";

export type ExaLike = {
  search(query: string, options: Record<string, unknown>): Promise<{ results: Array<{ title?: string | null; url: string; text?: string }> }>;
};

const EXCERPT_CHARS = 3000;

export function createExaCompetitors(client: ExaLike): CompetitorProvider {
  return {
    async findCompetitor({ businessName, oneLiner, ownUrl, hint }) {
      const ownDomain = ownUrl ? normalizeDomain(ownUrl) : undefined;
      // Phrased like the page we want (Exa matches descriptions); "Top alternative to X" beat the bare one-liner in testing.
      const query = hint ? `${hint} official website` : `Top alternative to ${businessName}: ${oneLiner || businessName}`;
      let res;
      try {
        res = await withTimeout(
          client.search(query, {
            type: "auto",
            category: "company",
            numResults: hint ? 3 : 6,
            ...(ownDomain ? { excludeDomains: [ownDomain] } : {}),
            contents: { text: { maxCharacters: EXCERPT_CHARS + 500 } },
          }),
          20_000,
          "competitor search",
        );
      } catch (err) {
        if (err instanceof ProviderError) throw err;
        throw new ProviderError("upstream", err instanceof Error ? err.message : String(err));
      }

      const ownName = businessName.toLowerCase();
      const pick = res.results.find((r) => {
        const domain = normalizeDomain(r.url);
        return domain !== ownDomain && !(r.title ?? "").toLowerCase().includes(ownName);
      });
      if (!pick) throw new ProviderError("not_found", "no competitor found");

      return {
        name: (pick.title ?? normalizeDomain(pick.url)).split(/[|–—-]/)[0].trim().slice(0, 80),
        url: pick.url,
        excerpt: (pick.text ?? "").slice(0, EXCERPT_CHARS),
      };
    },
  };
}
