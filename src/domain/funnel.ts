/**
 * Funnel maths for /admin. Step names mirror Ploy's own FTU chart so the two can be compared.
 */
export const FUNNEL_STEPS = [
  "ftu.opened",
  "ftu.first_input",
  "research.done",
  "profile.confirmed",
  "goal.chosen",
  "first_win.shown",
  "published",
  "upgrade.shown",
  "upgrade.clicked",
  "subscribed",
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];
export type FunnelEvent = { workspaceId: string | null; name: string };
export type FunnelRow = { step: FunnelStep; workspaces: number; pctOfStart: number };

/** Workspace → its latest confirmed persona (events are in time order). */
export function personaOf(events: Array<FunnelEvent & { props?: Record<string, unknown> }>): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of events) {
    if (e.workspaceId && e.name === "profile.confirmed" && typeof e.props?.persona === "string") map.set(e.workspaceId, e.props.persona);
  }
  return map;
}

/** Median seconds from a workspace's first `from` event to its first `to` event. Null when no workspace has both. */
export function medianSecondsBetween(events: Array<FunnelEvent & { createdAt: string }>, from: string, to: string): number | null {
  const firstAt = (name: string) => {
    const m = new Map<string, number>();
    for (const e of events) if (e.workspaceId && e.name === name && !m.has(e.workspaceId)) m.set(e.workspaceId, Date.parse(e.createdAt));
    return m;
  };
  const starts = firstAt(from);
  const ends = firstAt(to);
  const durations = [...starts].flatMap(([ws, s]) => (ends.has(ws) ? [(ends.get(ws)! - s) / 1000] : [])).sort((a, b) => a - b);
  if (!durations.length) return null;
  const mid = Math.floor(durations.length / 2);
  return durations.length % 2 ? durations[mid] : (durations[mid - 1] + durations[mid]) / 2;
}

/** Ploy's real FTU funnel (their chart, Sep 2026, % of valid starts within 6h), for side-by-side comparison. */
export const PLOY_BASELINE: Partial<Record<FunnelStep, number>> = {
  "ftu.opened": 100,
  "ftu.first_input": 70,
  "first_win.shown": 50,
  published: 16,
  "upgrade.shown": 4,
  subscribed: 1.5,
};

/** Distinct workspaces reaching each step, as a % of workspaces that opened the FTU. */
export function computeFunnel(events: FunnelEvent[]): FunnelRow[] {
  const byStep = new Map<string, Set<string>>();
  for (const e of events) {
    if (!e.workspaceId) continue;
    if (!byStep.has(e.name)) byStep.set(e.name, new Set());
    byStep.get(e.name)!.add(e.workspaceId);
  }
  const start = byStep.get("ftu.opened")?.size ?? 0;
  return FUNNEL_STEPS.map((step) => {
    const workspaces = byStep.get(step)?.size ?? 0;
    const pctOfStart = start === 0 ? 0 : Math.round((workspaces / start) * 1000) / 10;
    return { step, workspaces, pctOfStart };
  });
}
