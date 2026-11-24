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
