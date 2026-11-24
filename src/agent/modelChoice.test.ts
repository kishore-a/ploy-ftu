import { describe, expect, it } from "vitest";
import { chooseModel } from "./modelChoice";

describe("chooseModel", () => {
  it("prefers a direct Anthropic key, with the Anthropic model id", () => {
    expect(chooseModel({ anthropicKey: "k", gatewayKey: "g", isProd: true })).toEqual({ provider: "anthropic", modelId: "claude-opus-5-5" });
  });

  it("uses the AI Gateway when only gateway credentials exist", () => {
    expect(chooseModel({ gatewayKey: "g", isProd: true })).toEqual({ provider: "gateway", modelId: "anthropic/claude-opus-5.5" });
    expect(chooseModel({ vercelOidc: "t", isProd: true }).provider).toBe("gateway");
  });

  it("honours an AGENT_MODEL override for whichever provider is used", () => {
    expect(chooseModel({ anthropicKey: "k", isProd: false, override: "claude-sonnet-5-5" }).modelId).toBe("claude-sonnet-5-5");
  });

  it("falls back to the scripted model only in development", () => {
    expect(chooseModel({ isProd: false }).provider).toBe("scripted");
    expect(() => chooseModel({ isProd: true })).toThrow(/ANTHROPIC_API_KEY or AI_GATEWAY_API_KEY/);
  });
});
