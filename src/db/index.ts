import "server-only";
import { getEnv } from "@/lib/env";
import { createMemoryRepos } from "./memory";
import { getSupabase } from "./supabase/client";
import { createSupabaseRepos } from "./supabase/repos";
import type { Repos } from "./types";

// Survives Next dev hot reloads so the in-memory DB isn't wiped on every edit.
const globalForRepos = globalThis as unknown as { __ployRepos?: Repos };

/** Supabase when configured; in-memory fallback for local development without keys. */
export function getRepos(): Repos {
  if (globalForRepos.__ployRepos) return globalForRepos.__ployRepos;
  const env = getEnv();
  const repos = env.supabase ? createSupabaseRepos(getSupabase(env.supabase.url, env.supabase.secretKey)) : createMemoryRepos();
  globalForRepos.__ployRepos = repos;
  return repos;
}

export type { Repos } from "./types";
