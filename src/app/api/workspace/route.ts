/** Snapshot for the workspace panel (brand, phase, page). Refreshed by the client after each agent turn. */
import { getRepos } from "@/db";
import { loadSnapshot } from "@/lib/snapshot";
import { readWorkspaceId } from "@/lib/workspaceCookie";

export async function GET() {
  const workspaceId = await readWorkspaceId();
  if (!workspaceId) return Response.json({ error: "no_session" }, { status: 401 });
  const repos = getRepos();
  if (!(await repos.workspaces.get(workspaceId))) return Response.json({ error: "no_session" }, { status: 401 });
  return Response.json(await loadSnapshot(repos, workspaceId));
}
