/**
 * POST: resume the current workspace, or create one (rate-limited per IP) and log `ftu.opened`.
 * DELETE: "Start over" — forget the session cookie.
 */
import { getRepos } from "@/db";
import { getEnv } from "@/lib/env";
import { hashIp } from "@/lib/ip";
import { clearSession, currentWorkspace, hashSessionSecret, newSessionSecret, writeSessionSecret } from "@/lib/workspaceCookie";

export async function POST(req: Request) {
  const repos = getRepos();
  if (await currentWorkspace(repos)) return Response.json({ resumed: true });

  const env = getEnv();
  const ipHash = hashIp(req.headers, env.ipHashSalt);
  if ((await repos.workspaces.countRecentByIp(ipHash, 60 * 60 * 1000)) >= env.rateLimitPerHour) {
    return Response.json(
      { error: "rate_limited", message: "You've started a lot of sessions in the last hour. Please try again a bit later." },
      { status: 429 },
    );
  }

  const secret = newSessionSecret();
  const ws = await repos.workspaces.create({ ipHash, sessionHash: hashSessionSecret(secret) });
  await writeSessionSecret(secret);
  // Internal (team/test) runs are tagged so the funnel can exclude them, like Ploy's chart does.
  const body = (await req.json().catch(() => null)) as { internal?: unknown } | null;
  await repos.events.track({ workspaceId: ws.id, name: "ftu.opened", props: body?.internal === true ? { internal: true } : {} });
  return Response.json({ resumed: false });
}

export async function DELETE() {
  await clearSession();
  return Response.json({ ok: true });
}
