import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { parseEnv, DEFAULT_AGENT_MODEL } = await import("./env");

describe("parseEnv", () => {
  it("falls back to memory DB and mock vendors in development", () => {
    const env = parseEnv({ NODE_ENV: "development" });
    expect(env.supabase).toBeNull();
    expect(env.mockServices).toBe(true);
    expect(env.agentModel).toBe(DEFAULT_AGENT_MODEL);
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
    expect(env.mockServices).toBe(false);
    expect(env.supabase?.url).toBe("https://x.supabase.co");
  });

  it("treats blank strings as missing", () => {
    expect(parseEnv({ NODE_ENV: "development", FAL_KEY: "  " }).falKey).toBeUndefined();
  });
});
