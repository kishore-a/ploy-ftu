/**
 * Routing: persona + goal → which first win to build (and the plan/offer that follows).
 * Rows come from the `routes` table, so a path changes by editing data, not code.
 */
import type { Persona, Route } from "@/lib/schemas";

export type GoalOption = { id: string; label: string };

/** The goal chips to offer a persona, unique by goal, in table order. */
export function goalOptionsFor(routes: Route[], persona: Persona): GoalOption[] {
  const seen = new Set<string>();
  const options: GoalOption[] = [];
  for (const r of routes) {
    if (r.persona !== persona || seen.has(r.goalId)) continue;
    seen.add(r.goalId);
    options.push({ id: r.goalId, label: r.goalLabel });
  }
  return options;
}

/**
 * Picks the route for a persona + goal. v1 always uses variant "a";
 * the self-tuning add-on replaces this with an epsilon-greedy choice between variants.
 */
export function pickRoute(routes: Route[], persona: Persona, goalId: string): Route | null {
  const candidates = routes.filter((r) => r.persona === persona && r.goalId === goalId);
  return candidates.find((r) => r.variant === "a") ?? candidates[0] ?? null;
}

export function findRoute(routes: Route[], persona: Persona, goalId: string, variant: string): Route | null {
  return routes.find((r) => r.persona === persona && r.goalId === goalId && r.variant === variant) ?? null;
}
