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

/** Ploy's chart counts a milestone only if it is reached within 6h of opening the FTU. */
export const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

type RichEvent = FunnelEvent & { createdAt?: string; props?: Record<string, unknown> };
type FunnelOptions = { windowMs?: number };

/** Workspaces opened as internal (team / test runs), like Ploy excluding its own accounts. */
export function isInternal(events: RichEvent[]): Set<string> {
  const internal = new Set<string>();
  for (const e of events) if (e.workspaceId && e.name === "ftu.opened" && e.props?.internal === true) internal.add(e.workspaceId);
  return internal;
}

const pct = (n: number, of: number) => (of === 0 ? 0 : Math.round((n / of) * 1000) / 10);

/**
 * For each workspace that opened the FTU (internal runs excluded), the set of milestones it reached —
 * within `windowMs` of its first `ftu.opened` when a window is given.
 */
function reachedByWorkspace(events: RichEvent[], { windowMs }: FunnelOptions): Map<string, { openedAt: number; steps: Set<string> }> {
  const internal = isInternal(events);
  const runs = new Map<string, { openedAt: number; steps: Set<string> }>();
  for (const e of events) {
    if (e.workspaceId && e.name === "ftu.opened" && !internal.has(e.workspaceId) && !runs.has(e.workspaceId)) {
      runs.set(e.workspaceId, { openedAt: e.createdAt ? Date.parse(e.createdAt) : 0, steps: new Set(["ftu.opened"]) });
    }
  }
  for (const e of events) {
    const run = e.workspaceId ? runs.get(e.workspaceId) : undefined;
    if (!run) continue;
    const inWindow = !windowMs || !e.createdAt || Date.parse(e.createdAt) - run.openedAt <= windowMs;
    if (inWindow) run.steps.add(e.name);
  }
  return runs;
}

/** Distinct workspaces reaching each step, as a % of (non-internal) workspaces that opened the FTU. */
export function computeFunnel(events: RichEvent[], opts: FunnelOptions = {}): FunnelRow[] {
  const runs = [...reachedByWorkspace(events, opts).values()];
  return FUNNEL_STEPS.map((step) => {
    const workspaces = runs.filter((r) => r.steps.has(step)).length;
    return { step, workspaces, pctOfStart: pct(workspaces, runs.length) };
  });
}

export type DailyPoint = { date: string; opened: number; pct: Record<string, number> };

/** Ploy's chart: per day the run opened (UTC), % of opened runs that reached each milestone within the window. */
export function dailyFunnel(
  events: RichEvent[],
  { steps, windowMs, endDate, days }: { steps: readonly string[]; windowMs: number; endDate: string; days: number },
): DailyPoint[] {
  const runs = [...reachedByWorkspace(events, { windowMs }).values()];
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const onDay = runs.filter((r) => new Date(r.openedAt).toISOString().slice(0, 10) === date);
    const point: DailyPoint = { date, opened: onDay.length, pct: {} };
    for (const step of steps) point.pct[step] = pct(onDay.filter((r) => r.steps.has(step)).length, onDay.length);
    return point;
  });
}
