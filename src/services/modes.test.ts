import { describe, expect, it } from "vitest";
import { serviceModes } from "./modes";

describe("serviceModes", () => {
  it("makes each vendor real as soon as its own key exists", () => {
    expect(serviceModes({ falKey: "f", hasSupabase: true, forceMocks: false })).toEqual({
      research: "mock", competitor: "mock", images: "real", storage: "real",
    });
  });

  it("uses real everything when all keys exist", () => {
    expect(serviceModes({ falKey: "f", firecrawlKey: "c", exaKey: "e", hasSupabase: true, forceMocks: false })).toEqual({
      research: "real", competitor: "real", images: "real", storage: "real",
    });
  });

  it("MOCK_SERVICES=1 forces every vendor to mock (storage too)", () => {
    expect(serviceModes({ falKey: "f", firecrawlKey: "c", exaKey: "e", hasSupabase: true, forceMocks: true })).toEqual({
      research: "mock", competitor: "mock", images: "mock", storage: "mock",
    });
  });

  it("keeps storage mock without Supabase", () => {
    expect(serviceModes({ falKey: "f", hasSupabase: false, forceMocks: false }).storage).toBe("mock");
  });
});
