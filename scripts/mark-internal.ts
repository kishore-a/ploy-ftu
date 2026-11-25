/**
 * Tags every FTU run opened before a cut-off as internal (team/test), so /admin excludes it.
 * Nothing is deleted. Usage: npm run db:mark-internal -- 2026-11-25T01:00:00Z
 */
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });

async function main() {
  const before = process.argv[2];
  if (!before || Number.isNaN(Date.parse(before))) throw new Error("Pass an ISO timestamp cut-off, e.g. 2026-11-25T01:00:00Z");
  const sql = postgres(process.env.SUPABASE_DB_URL!, { ssl: "require", max: 1 });
  const rows = await sql`
    update events set props = props || '{"internal": true}'::jsonb
    where name = 'ftu.opened' and created_at < ${before} and coalesce(props->>'internal', 'false') <> 'true'
    returning workspace_id`;
  console.log(`tagged ${rows.length} runs as internal (opened before ${before})`);
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
