/**
 * POST: resume the current workspace, or create one (rate-limited per IP) and log `ftu.opened`.
 * DELETE: "Start over" — forget the workspace cookie.
 */
import { getRepos } from "@/db";
import { getEnv } from "@/lib/env";
import { hashIp } from "@/lib/ip";
import { clearWorkspaceId, readWorkspaceId, writeWorkspaceId } from "@/lib/workspaceCookie";

const MAX_NEW_WORKSPACES_PER_HOUR = 5;

export async function POST(req: Request) {
  const repos = getRepos();
  const existing = await readWorkspaceId();
  if (existing && (await repos.workspaces.get(existing))) {
    return Response.json({ workspaceId: existing, resumed: true });
  }

  const ipHash = hashIp(req.headers, getEnv().ipHashSalt);
  if ((await repos.workspaces.countRecentByIp(ipHash, 60 * 60 * 1000)) >= MAX_NEW_WORKSPACES_PER_HOUR) {
    return Response.json(
      { error: "rate_limited", message: "You've started a lot of sessions in the last hour. Please try again a bit later." },
      { status: 429 },
    );
  }

  const ws = await repos.workspaces.create({ ipHash });
  await writeWorkspaceId(ws.id);
  await repos.events.track({ workspaceId: ws.id, name: "ftu.opened" });
  return Response.json({ workspaceId: ws.id, resumed: false });
}

export async function DELETE() {
  await clearWorkspaceId();
  return Response.json({ ok: true });
}
