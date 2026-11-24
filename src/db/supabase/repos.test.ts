/**
 * Runs the shared repo contract against a real Supabase project.
 * Skipped unless .env.local has NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY and RUN_DB_TESTS=1.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { afterAll, describe, it } from "vitest";
import { runRepoContract } from "../repos.contract";
import { createSupabaseRepos } from "./repos";

config({ path: ".env.local", quiet: true });
const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const url = rawUrl ? new URL(rawUrl).origin : undefined;
const key = process.env.SUPABASE_SECRET_KEY?.trim();

if (url && key && process.env.RUN_DB_TESTS === "1") {
  const db = createClient(url, key, { auth: { persistSession: false } });
  runRepoContract("supabase", () => createSupabaseRepos(db));

  // The contract writes real rows; remove them so they never show up in the /admin funnel.
  // (Test workspaces use ip hashes starting with "ip-"; cascades remove their pages/brands/assets/messages.)
  afterAll(async () => {
    const { data } = await db.from("workspaces").select("id").like("ip_hash", "ip-%");
    const ids = (data ?? []).map((r) => r.id);
    if (ids.length) {
      await db.from("events").delete().in("workspace_id", ids);
      await db.from("workspaces").delete().in("id", ids);
    }
    await db.from("scrape_cache").delete().like("domain", "cache-%");
  });
} else {
  describe.skip("Repos contract: supabase (set RUN_DB_TESTS=1 with Supabase env)", () => {
    it("skipped", () => {});
  });
}
