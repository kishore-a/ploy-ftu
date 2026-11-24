import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";
import { getEnv } from "@/lib/env";
import { chooseModel } from "./modelChoice";

/** Builds the agent's model from the configured credentials (see modelChoice.ts for the order). */
export async function getAgentModel(): Promise<LanguageModel> {
  const env = getEnv();
  const choice = chooseModel({
    anthropicKey: env.anthropicKey,
    gatewayKey: process.env.AI_GATEWAY_API_KEY?.trim() || undefined,
    vercelOidc: process.env.VERCEL_OIDC_TOKEN || undefined,
    isProd: env.isProd,
    override: env.agentModelOverride,
  });
  switch (choice.provider) {
    case "anthropic":
      return createAnthropic({ apiKey: env.anthropicKey })(choice.modelId);
    case "gateway":
      return choice.modelId; // a plain string is routed through the Vercel AI Gateway
    case "scripted": {
      const { createScriptedModel } = await import("./scriptedModel");
      return createScriptedModel();
    }
  }
}
