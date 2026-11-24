/**
 * The agent endpoint. Thin by design: resolve the session, merge the browser's newest message into the
 * stored (repaired) history, apply spend limits, and hand off to runAgent (which streams the reply).
 */
import { after } from "next/server";
import { z } from "zod";
import type { UIMessage } from "ai";
import { getRepos } from "@/db";
import { currentWorkspace } from "@/lib/workspaceCookie";
import { mergeIncoming, sanitizeHistory } from "@/agent/messages";
import { getAgentModel } from "@/agent/model";
import { runAgent } from "@/agent/runAgent";
import { getServices } from "@/services";

// Image generation can take 20–40s; give the whole turn room (Vercel Fluid compute allows 300s).
export const maxDuration = 300;

/** An onboarding needs ~6–10 turns; this caps model spend per workspace. */
const MAX_ASSISTANT_TURNS = 40;

const Body = z.object({
  message: z.object({ id: z.string().min(1).max(64), role: z.enum(["user", "assistant"]), parts: z.array(z.unknown()).max(50) }),
});

export async function POST(req: Request) {
  const repos = getRepos();
  const ws = await currentWorkspace(repos);
  if (!ws) return Response.json({ error: "no_session" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });

  const stored = sanitizeHistory(await repos.messages.load(ws.id));
  if (stored.filter((m) => m.role === "assistant").length >= MAX_ASSISTANT_TURNS) {
    return Response.json({ error: "turn_limit", message: "This demo workspace has reached its limit. Start over to try again." }, { status: 429 });
  }

  const { messages, isFirstUserMessage, changed } = mergeIncoming(stored, parsed.data.message as UIMessage);
  // Nothing new (re-sent or forged message): don't spend a model run.
  if (!changed) return Response.json({ error: "nothing_new" }, { status: 409 });
  if (isFirstUserMessage) await repos.events.track({ workspaceId: ws.id, name: "ftu.first_input" });

  const ctx = { workspaceId: ws.id, repos, services: getServices(), routes: await repos.routes.listActive() };
  return runAgent(ctx, messages, await getAgentModel(), { waitUntil: (p) => after(p) });
}
