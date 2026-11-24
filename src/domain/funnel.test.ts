import { describe, expect, it } from "vitest";
import { computeFunnel, FUNNEL_STEPS } from "./funnel";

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
