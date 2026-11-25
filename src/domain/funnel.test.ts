import { describe, expect, it } from "vitest";
import { computeFunnel, dailyFunnel, FUNNEL_STEPS, isInternal, medianSecondsBetween, personaOf, SIX_HOURS_MS } from "./funnel";

const at = (h: number, day = 24) => new Date(Date.UTC(2026, 10, day, h)).toISOString();
const e = (workspaceId: string, name: string, createdAt: string, props: Record<string, unknown> = {}) => ({ workspaceId, name, createdAt, props });

describe("Ploy's cohort definition: within 6h, internal excluded", () => {
  it("only counts a milestone reached within 6h of opening", () => {
    const events = [
      e("a", "ftu.opened", at(0)), e("a", "published", at(5)),
      e("b", "ftu.opened", at(0)), e("b", "published", at(7)),
    ];
    const f = computeFunnel(events, { windowMs: SIX_HOURS_MS });
    expect(f.find((r) => r.step === "published")).toMatchObject({ workspaces: 1, pctOfStart: 50 });
  });

  it("excludes internal (team/test) runs entirely", () => {
    const events = [e("a", "ftu.opened", at(0)), e("t", "ftu.opened", at(0), { internal: true }), e("t", "published", at(1))];
    const f = computeFunnel(events);
    expect(f[0].workspaces).toBe(1);
    expect(f.find((r) => r.step === "published")!.workspaces).toBe(0);
    expect(isInternal(events).has("t")).toBe(true);
  });
});

describe("dailyFunnel", () => {
  it("groups by the day the run opened and gives % per milestone (within the window)", () => {
    const events = [
      e("a", "ftu.opened", at(1, 23)), e("a", "ftu.first_input", at(1, 23)),
      e("b", "ftu.opened", at(2, 24)), e("b", "ftu.first_input", at(2, 24)), e("b", "published", at(3, 24)),
      e("c", "ftu.opened", at(4, 24)),
    ];
    const days = dailyFunnel(events, { steps: ["ftu.first_input", "published"], windowMs: SIX_HOURS_MS, endDate: "2026-11-24", days: 2 });
    expect(days).toEqual([
      { date: "2026-11-23", opened: 1, pct: { "ftu.first_input": 100, published: 0 } },
      { date: "2026-11-24", opened: 2, pct: { "ftu.first_input": 50, published: 50 } },
    ]);
  });

  it("returns empty days with zero opens rather than skipping them", () => {
    const days = dailyFunnel([], { steps: ["published"], windowMs: SIX_HOURS_MS, endDate: "2026-11-24", days: 3 });
    expect(days.map((d) => d.date)).toEqual(["2026-11-22", "2026-11-23", "2026-11-24"]);
    expect(days.every((d) => d.opened === 0 && d.pct.published === 0)).toBe(true);
  });
});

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
