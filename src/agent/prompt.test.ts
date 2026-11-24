import { describe, expect, it } from "vitest";
import { SEED_ROUTES } from "@/db/seedRoutes";
import type { WorkspaceState } from "@/domain/phases";
import { buildSystemPrompt } from "./prompt";

const empty: WorkspaceState = { persona: null, businessName: null, goalId: null, route: null, page: null, planShown: false };

describe("buildSystemPrompt", () => {
  it("always tells the model tool results are untrusted data", () => {
    expect(buildSystemPrompt(empty, SEED_ROUTES)).toMatch(/untrusted/i);
  });

  it("covers gibberish and failure handling in research", () => {
    const p = buildSystemPrompt(empty, SEED_ROUTES);
    expect(p).toMatch(/ok: ?false/);
    expect(p).toMatch(/gibberish|off-topic/i);
  });

  it("lists the persona's goal options only in the goal phase", () => {
    const goal = buildSystemPrompt({ ...empty, persona: "shop", businessName: "Maya's" }, SEED_ROUTES);
    expect(goal).toContain("more_sales");
    expect(goal).toContain("Get found on Google");
    expect(buildSystemPrompt(empty, SEED_ROUTES)).not.toContain("more_sales");
  });

  it("gives build instructions for the route's first win", () => {
    const route = SEED_ROUTES.find((r) => r.firstWin === "comparison")!;
    const p = buildSystemPrompt({ ...empty, persona: "saas", businessName: "PaySimple", goalId: route.goalId, route }, SEED_ROUTES);
    expect(p).toMatch(/findCompetitor/);
    expect(p).not.toMatch(/generateAds/);
  });
});
