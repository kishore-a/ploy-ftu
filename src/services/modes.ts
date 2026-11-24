/** Per-vendor real/mock choice: each vendor goes real when its own key exists (MOCK_SERVICES=1 forces all mocks). */
export type Mode = "real" | "mock";
export type ServiceModes = { research: Mode; competitor: Mode; images: Mode; storage: Mode };

export function serviceModes(c: { firecrawlKey?: string; exaKey?: string; falKey?: string; hasSupabase: boolean; forceMocks: boolean }): ServiceModes {
  const real = (has: unknown): Mode => (has && !c.forceMocks ? "real" : "mock");
  return { research: real(c.firecrawlKey), competitor: real(c.exaKey), images: real(c.falKey), storage: real(c.hasSupabase) };
}
