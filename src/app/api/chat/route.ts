/**
 * The agent endpoint. Thin by design: authenticate the workspace cookie, merge the browser's newest
 * message into the stored history, and hand off to runAgent (which streams the reply).
 */
import { z } from "zod";
import type { UIMessage } from "ai";
import { getRepos } from "@/db";
import { readWorkspaceId } from "@/lib/workspaceCookie";
import { mergeIncoming } from "@/agent/messages";
import { getAgentModel } from "@/agent/model";
import { runAgent } from "@/agent/runAgent";
import { getServices } from "@/services";

// Image generation can take 20–40s; give the whole turn room (Vercel Fluid compute allows 300s).
export const maxDuration = 300;

const Body = z.object({
  message: z.object({ id: z.string().min(1).max(64), role: z.enum(["user", "assistant"]), parts: z.array(z.unknown()).max(50) }),
});

export async function POST(req: Request) {
  const workspaceId = await readWorkspaceId();
  if (!workspaceId) return Response.json({ error: "no_session" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });

  const repos = getRepos();
  if (!(await repos.workspaces.get(workspaceId))) return Response.json({ error: "no_session" }, { status: 401 });

  const stored = await repos.messages.load(workspaceId);
  const { messages, isFirstUserMessage } = mergeIncoming(stored, parsed.data.message as UIMessage);
  if (isFirstUserMessage) await repos.events.track({ workspaceId, name: "ftu.first_input" });

  const ctx = { workspaceId, repos, services: getServices(), routes: await repos.routes.listActive() };
  return runAgent(ctx, messages, await getAgentModel());
}
