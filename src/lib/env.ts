import "server-only";
import { z } from "zod";

/**
 * Environment, validated once and cached.
 * Production: Supabase + gateway keys are required (fail fast with a clear message).
 * Development: anything missing falls back to the in-memory DB / mock vendors so the app still runs.
 */
const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const Schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SUPABASE_URL: optional,
  SUPABASE_SECRET_KEY: optional,
  AI_GATEWAY_API_KEY: optional,
  ANTHROPIC_API_KEY: optional,
  VERCEL_OIDC_TOKEN: optional,
  AGENT_MODEL: optional,
  FAL_KEY: optional,
  FIRECRAWL_API_KEY: optional,
  EXA_API_KEY: optional,
  MOCK_SERVICES: optional,
  ADMIN_KEY: optional,
  IP_HASH_SALT: optional,
  RATE_LIMIT_PER_HOUR: optional,
});

export type Env = {
  isProd: boolean;
  supabase: { url: string; secretKey: string } | null;
  /** AGENT_MODEL, if set; otherwise each provider's default (src/agent/modelChoice.ts). */
  agentModelOverride?: string;
  anthropicKey?: string;
  falKey?: string;
  firecrawlKey?: string;
  exaKey?: string;
  /** MOCK_SERVICES=1: every vendor uses its mock, even when keys exist. */
  forceMocks: boolean;
  adminKey?: string;
  ipHashSalt: string;
  /** New workspaces allowed per IP per hour. */
  rateLimitPerHour: number;
};

let cached: Env | null = null;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const e = Schema.parse(source);
  const isProd = e.NODE_ENV === "production";
  // Tolerate a pasted API URL like "https://x.supabase.co/rest/v1/": the client wants just the origin.
  const supabase = e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SECRET_KEY ? { url: new URL(e.NEXT_PUBLIC_SUPABASE_URL).origin, secretKey: e.SUPABASE_SECRET_KEY } : null;
  const vendorKeysMissing = !e.FAL_KEY || !e.FIRECRAWL_API_KEY || !e.EXA_API_KEY;

  if (isProd) {
    const missing = [
      !supabase && "NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY",
      !e.ANTHROPIC_API_KEY && !e.AI_GATEWAY_API_KEY && !e.VERCEL_OIDC_TOKEN && "ANTHROPIC_API_KEY or AI_GATEWAY_API_KEY",
      e.MOCK_SERVICES !== "1" && vendorKeysMissing && "FAL_KEY / FIRECRAWL_API_KEY / EXA_API_KEY",
    ].filter(Boolean);
    if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return {
    isProd,
    supabase,
    agentModelOverride: e.AGENT_MODEL,
    anthropicKey: e.ANTHROPIC_API_KEY,
    falKey: e.FAL_KEY,
    firecrawlKey: e.FIRECRAWL_API_KEY,
    exaKey: e.EXA_API_KEY,
    forceMocks: e.MOCK_SERVICES === "1",
    adminKey: e.ADMIN_KEY,
    ipHashSalt: e.IP_HASH_SALT ?? "ploy-ftu",
    rateLimitPerHour: Number(e.RATE_LIMIT_PER_HOUR) || (isProd ? 5 : 100),
  };
}

export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
