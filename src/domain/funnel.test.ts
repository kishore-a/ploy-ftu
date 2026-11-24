import { describe, expect, it } from "vitest";
import { computeFunnel, FUNNEL_STEPS, medianSecondsBetween, personaOf } from "./funnel";

describe("personaOf", () => {
  it("maps each workspace to its latest confirmed persona", () => {
    const m = personaOf([
      { workspaceId: "a", name: "profile.confirmed", props: { persona: "shop" } },
      { workspaceId: "a", name: "profile.confirmed", props: { persona: "saas" } },
      { workspaceId: "b", name: "ftu.opened", props: {} },
    ]);
    expect(m.get("a")).toBe("saas");
    expect(m.has("b")).toBe(false);
  });
});

describe("medianSecondsBetween", () => {
  it("takes the median of first-from → first-to per workspace, skipping incomplete ones", () => {
    const t = (s: number) => new Date(Date.UTC(2026, 10, 24, 12, 0, s)).toISOString();
    const events = [
      { workspaceId: "a", name: "ftu.first_input", createdAt: t(0) },
      { workspaceId: "a", name: "first_win.shown", createdAt: t(40) },
      { workspaceId: "b", name: "ftu.first_input", createdAt: t(0) },
      { workspaceId: "b", name: "first_win.shown", createdAt: t(100) },
      { workspaceId: "c", name: "ftu.first_input", createdAt: t(0) },
      { workspaceId: "d", name: "ftu.first_input", createdAt: t(0) },
      { workspaceId: "d", name: "first_win.shown", createdAt: t(60) },
    ];
    expect(medianSecondsBetween(events, "ftu.first_input", "first_win.shown")).toBe(60);
    expect(medianSecondsBetween([], "ftu.first_input", "first_win.shown")).toBeNull();
  });
});

const ev = (workspaceId: string, name: string) => ({ workspaceId, name });

describe("computeFunnel", () => {
  it("counts distinct workspaces per step relative to opens", () => {
    const events = [
      ev("a", "ftu.opened"), ev("b", "ftu.opened"), ev("c", "ftu.opened"),
      ev("a", "ftu.first_input"), ev("b", "ftu.first_input"),
      ev("a", "published"),
    ];
    const f = computeFunnel(events);
    const get = (step: string) => f.find((s) => s.step === step)!;
    expect(get("ftu.opened")).toMatchObject({ workspaces: 3, pctOfStart: 100 });
    expect(get("ftu.first_input")).toMatchObject({ workspaces: 2, pctOfStart: 66.7 });
    expect(get("published")).toMatchObject({ workspaces: 1, pctOfStart: 33.3 });
  });

  it("counts a workspace once even with duplicate events", () => {
    const f = computeFunnel([ev("a", "ftu.opened"), ev("a", "published"), ev("a", "published")]);
    expect(f.find((s) => s.step === "published")!.workspaces).toBe(1);
  });

  it("returns every step in order, with zeros when empty", () => {
    const f = computeFunnel([]);
    expect(f.map((s) => s.step)).toEqual(FUNNEL_STEPS);
    expect(f.every((s) => s.workspaces === 0 && s.pctOfStart === 0)).toBe(true);
  });

  it("ignores events without a workspace and tool failures", () => {
    const f = computeFunnel([{ workspaceId: null, name: "ftu.opened" }, ev("a", "tool.failed")]);
    expect(f[0].workspaces).toBe(0);
    expect(FUNNEL_STEPS).not.toContain("tool.failed");
  });
});
