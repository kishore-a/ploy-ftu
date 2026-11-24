/**
 * Applies supabase/migrations/*.sql in order, then upserts the routing table from SEED_ROUTES
 * (single source of truth for the seed). Usage: npm run db:migrate   (reads .env.local)
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import postgres from "postgres";
import { SEED_ROUTES } from "../src/db/seedRoutes";

config({ path: ".env.local" });

async function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("SUPABASE_DB_URL is not set in .env.local");
  const sql = postgres(url, { ssl: "require", max: 1 });

  const dir = join(process.cwd(), "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    process.stdout.write(`applying ${file} … `);
    await sql.unsafe(readFileSync(join(dir, file), "utf8"));
    console.log("ok");
  }

  for (const [i, r] of SEED_ROUTES.entries()) {
    await sql`
      insert into routes (persona, goal_id, goal_label, variant, first_win, next_steps, upgrade_offer, sort_order)
      values (${r.persona}, ${r.goalId}, ${r.goalLabel}, ${r.variant}, ${r.firstWin},
              ${sql.json(r.nextSteps)}, ${sql.json(r.upgradeOffer)}, ${i})
      on conflict (persona, goal_id, variant) do update set
        goal_label = excluded.goal_label, first_win = excluded.first_win, next_steps = excluded.next_steps,
        upgrade_offer = excluded.upgrade_offer, sort_order = excluded.sort_order`;
  }
  console.log(`seeded ${SEED_ROUTES.length} routes`);
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
