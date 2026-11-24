/** Snapshot for the workspace panel (brand, phase, page). Refreshed by the client after each agent turn. */
import { connection } from "next/server";
import { getRepos } from "@/db";
import { loadSnapshot } from "@/lib/snapshot";
import { currentWorkspace } from "@/lib/workspaceCookie";

export async function GET() {
  await connection(); // per-visitor data: never prerender or cache this route
  const repos = getRepos();
  const ws = await currentWorkspace(repos);
  if (!ws) return Response.json({ error: "no_session" }, { status: 401 });
  return Response.json(await loadSnapshot(repos, ws.id));
}
