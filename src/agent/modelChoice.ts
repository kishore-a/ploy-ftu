/**
 * Which LLM runs the agent. Pure decision, so it is unit-tested; src/agent/model.ts builds the client.
 *  1. ANTHROPIC_API_KEY  → Anthropic API directly (model ids like "claude-opus-5-5")
 *  2. AI Gateway key / Vercel OIDC token → Vercel AI Gateway (ids like "anthropic/claude-opus-5.5")
 *  3. neither, local dev → scripted stand-in (exercises the tools without credits)
 *  4. neither, production → refuse to start
 */
export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
export const DEFAULT_GATEWAY_MODEL = "anthropic/claude-opus-5.5";

export type ModelChoice = { provider: "anthropic" | "gateway" | "scripted"; modelId: string };

export function chooseModel(c: { anthropicKey?: string; gatewayKey?: string; vercelOidc?: string; isProd: boolean; override?: string }): ModelChoice {
  if (c.anthropicKey) return { provider: "anthropic", modelId: c.override ?? DEFAULT_ANTHROPIC_MODEL };
  if (c.gatewayKey || c.vercelOidc) return { provider: "gateway", modelId: c.override ?? DEFAULT_GATEWAY_MODEL };
  if (!c.isProd) return { provider: "scripted", modelId: "scripted-dev-model" };
  throw new Error("No LLM credentials: set ANTHROPIC_API_KEY or AI_GATEWAY_API_KEY");
}
