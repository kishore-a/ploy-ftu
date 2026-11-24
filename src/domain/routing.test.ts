import { describe, expect, it } from "vitest";
import { SEED_ROUTES } from "@/db/seedRoutes";
import { Route } from "@/lib/schemas";
import { goalOptionsFor, pickRoute } from "./routing";

describe("goalOptionsFor", () => {
  it("lists the shop goals in seed order", () => {
    expect(goalOptionsFor(SEED_ROUTES, "shop").map((o) => o.label)).toEqual([
      "More sales",
      "Launch a new product",
      "Get found on Google",
    ]);
  });

  it("dedupes goals that have several variants", () => {
    const routes = [...SEED_ROUTES, { ...SEED_ROUTES[0], variant: "b" }];
    expect(goalOptionsFor(routes, "shop")).toHaveLength(3);
  });
});

describe("SEED_ROUTES", () => {
  it("every row is a valid Route and each persona has goals", () => {
    for (const r of SEED_ROUTES) expect(() => Route.parse(r)).not.toThrow();
    expect(goalOptionsFor(SEED_ROUTES, "saas")).toHaveLength(3);
    expect(goalOptionsFor(SEED_ROUTES, "local")).toHaveLength(3);
  });
});

describe("pickRoute", () => {
  it("returns the matching route", () => {
    expect(pickRoute(SEED_ROUTES, "saas", "win_competitor")?.firstWin).toBe("comparison");
  });

  it("returns null for an unknown goal", () => {
    expect(pickRoute(SEED_ROUTES, "shop", "world_domination")).toBeNull();
  });

  it("returns null for a goal that belongs to another persona", () => {
    expect(pickRoute(SEED_ROUTES, "shop", "more_bookings")).toBeNull();
  });
});
