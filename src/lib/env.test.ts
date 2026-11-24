import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { parseEnv } = await import("./env");

describe("parseEnv", () => {
  it("falls back to memory DB and mock vendors in development", () => {
    const env = parseEnv({ NODE_ENV: "development" });
    expect(env.supabase).toBeNull();
    expect(env.forceMocks).toBe(false); // vendors fall back per key (services/modes.ts)
    expect(env.agentModelOverride).toBeUndefined();
  });

  it("fails fast in production when required keys are missing", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow(/Missing required environment variables/);
  });

  it("uses real vendors when all keys are present", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_x",
      AI_GATEWAY_API_KEY: "k",
      FAL_KEY: "f",
      FIRECRAWL_API_KEY: "fc",
      EXA_API_KEY: "e",
    });
    expect(env.forceMocks).toBe(false);
    expect(env.supabase?.url).toBe("https://x.supabase.co");
  });

  it("rate limit defaults to 5/hour in production and 100 in development, overridable", () => {
    const prod = { NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://x", SUPABASE_SECRET_KEY: "s", AI_GATEWAY_API_KEY: "k", MOCK_SERVICES: "1" };
    expect(parseEnv(prod).rateLimitPerHour).toBe(5);
    expect(parseEnv({ NODE_ENV: "development" }).rateLimitPerHour).toBe(100);
    expect(parseEnv({ ...prod, RATE_LIMIT_PER_HOUR: "20" }).rateLimitPerHour).toBe(20);
  });

  it("normalises a pasted Supabase URL to its origin (e.g. with /rest/v1/ and spaces)", () => {
    const env = parseEnv({ NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: " https://abc.supabase.co/rest/v1/ ", SUPABASE_SECRET_KEY: "s" });
    expect(env.supabase?.url).toBe("https://abc.supabase.co");
  });

  it("accepts a direct Anthropic key instead of the gateway in production", () => {
    const env = parseEnv({ NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "s", ANTHROPIC_API_KEY: "sk-ant-x", MOCK_SERVICES: "1" });
    expect(env.anthropicKey).toBe("sk-ant-x");
  });

  it("treats blank strings as missing", () => {
    expect(parseEnv({ NODE_ENV: "development", FAL_KEY: "  " }).falKey).toBeUndefined();
  });
});
