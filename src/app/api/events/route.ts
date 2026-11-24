/** Client-originated funnel events. Only an allow-list is accepted; the workspace comes from the session cookie. */
import { z } from "zod";
import { getRepos } from "@/db";
import { currentWorkspace } from "@/lib/workspaceCookie";

const CLIENT_EVENTS = ["upgrade.clicked", "subscribed"] as const;
const Body = z.object({
  name: z.enum(CLIENT_EVENTS),
  props: z.record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean()])).optional(),
});

export async function POST(req: Request) {
  const repos = getRepos();
  const ws = await currentWorkspace(repos);
  if (!ws) return Response.json({ error: "no_session" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });

  await repos.events.track({ workspaceId: ws.id, name: parsed.data.name, props: parsed.data.props });
  return Response.json({ ok: true });
}
