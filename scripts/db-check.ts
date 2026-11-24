/**
 * Health check for the configured Supabase project: row counts and the storage bucket.
 * Usage: npm run db:check
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim()).origin;
  const db = createClient(url, process.env.SUPABASE_SECRET_KEY!.trim(), { auth: { persistSession: false } });

  const count = async (t: string) => (await db.from(t).select("*", { count: "exact", head: true })).count;
  console.log(`workspaces=${await count("workspaces")} events=${await count("events")} routes=${await count("routes")} pages=${await count("pages")}`);

  const { data: buckets, error } = await db.storage.listBuckets();
  console.log("buckets:", error?.message ?? buckets?.map((b) => `${b.id}(public=${b.public})`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
