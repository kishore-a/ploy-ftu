/**
 * Runs the shared repo contract against a real Supabase project.
 * Skipped unless .env.local has NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY and RUN_DB_TESTS=1.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { describe, it } from "vitest";
import { runRepoContract } from "../repos.contract";
import { createSupabaseRepos } from "./repos";

config({ path: ".env.local", quiet: true });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;

if (url && key && process.env.RUN_DB_TESTS === "1") {
  runRepoContract("supabase", () => createSupabaseRepos(createClient(url, key, { auth: { persistSession: false } })));
} else {
  describe.skip("Repos contract: supabase (set RUN_DB_TESTS=1 with Supabase env)", () => {
    it("skipped", () => {});
  });
}
