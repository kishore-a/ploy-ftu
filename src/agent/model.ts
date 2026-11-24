import "server-only";
import type { LanguageModel } from "ai";
import { getEnv } from "@/lib/env";

/**
 * The agent's model: a Vercel AI Gateway model id (e.g. "anthropic/claude-sonnet-5.5").
 * In local development without a gateway key, a scripted stand-in drives the same tools.
 */
export async function getAgentModel(): Promise<LanguageModel> {
  const env = getEnv();
  const hasGateway = Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
  if (!hasGateway && !env.isProd) {
    const { createScriptedModel } = await import("./scriptedModel");
    return createScriptedModel();
  }
  return env.agentModel;
}
