import { describe, expect, it } from "vitest";
import { SEED_ROUTES } from "@/db/seedRoutes";
import { derivePhase, toolsForPhase, type WorkspaceState } from "./phases";

const empty: WorkspaceState = { persona: null, businessName: null, goalId: null, route: null, page: null, planShown: false };
const shopRoute = SEED_ROUTES.find((r) => r.persona === "shop" && r.goalId === "more_sales")!;
const saasRoute = SEED_ROUTES.find((r) => r.firstWin === "comparison")!;
const contentRoute = SEED_ROUTES.find((r) => r.persona === "content")!;

describe("derivePhase", () => {
  it("starts in research", () => {
    expect(derivePhase(empty)).toBe("research");
  });

  it("stays in research until both persona and business name are known", () => {
    expect(derivePhase({ ...empty, persona: "shop" })).toBe("research");
  });

  it("moves to goal once the profile is saved", () => {
    expect(derivePhase({ ...empty, persona: "shop", businessName: "Maya's Candles" })).toBe("goal");
  });

  it("moves to build once a route is picked", () => {
    expect(derivePhase({ ...empty, persona: "shop", businessName: "M", goalId: "more_sales", route: shopRoute })).toBe("build");
  });

  it("stays in build after a refresh mid-generation (route but no page)", () => {
    const s = { ...empty, persona: "shop" as const, businessName: "M", goalId: "more_sales", route: shopRoute, page: null };
    expect(derivePhase(s)).toBe("build");
  });

  it("moves to launch once a draft page exists", () => {
    const s = { ...empty, persona: "shop" as const, businessName: "M", route: shopRoute, page: { id: "p", publishedAt: null } };
    expect(derivePhase(s)).toBe("launch");
  });

  it("is done when published and the plan was shown", () => {
    const s = { ...empty, persona: "shop" as const, businessName: "M", route: shopRoute, page: { id: "p", publishedAt: "2026-11-24" }, planShown: true };
    expect(derivePhase(s)).toBe("done");
  });

  it("content persona skips building and goes straight to launch", () => {
    expect(derivePhase({ ...empty, persona: "content", businessName: "Blog", route: contentRoute })).toBe("launch");
  });
});

describe("toolsForPhase", () => {
  it("exposes only research tools at the start", () => {
    expect(toolsForPhase("research", null)).toEqual(["researchWebsite", "saveProfile", "askUser"]);
  });

  it("build tools depend on the route's first win", () => {
    const tools = toolsForPhase("build", saasRoute);
    expect(tools).toContain("findCompetitor");
    expect(tools).not.toContain("generateAds");
    expect(toolsForPhase("build", shopRoute)).toContain("generateAds");
  });

  it("build without a route exposes nothing but askUser", () => {
    expect(toolsForPhase("build", null)).toEqual(["askUser"]);
  });

  it("done has no tools", () => {
    expect(toolsForPhase("done", shopRoute)).toEqual([]);
  });
});
