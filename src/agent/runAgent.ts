/**
 * Runs one agent turn and streams it back as a UI message stream.
 *
 * The "rails": before EVERY step (not just every request) we reload the workspace from the DB,
 * derive the phase, and set the active tools + instructions for that phase. So when the user taps
 * "More sales", setGoal saves the route, and the very next step of the same reply already has the
 * build tools — the agent goes straight into making ads.
 */
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessage,
} from "ai";
import { derivePhase, toolsForPhase } from "@/domain/phases";
import { loadWorkspaceState } from "@/db/state";
import type { AgentContext } from "./context";
import { buildSystemPrompt } from "./prompt";
import { buildTools } from "./tools";

export const MAX_STEPS = 8;
const createMessageId = createIdGenerator({ prefix: "msg", size: 16 });

async function railsFor(ctx: AgentContext) {
  const state = await loadWorkspaceState(ctx.repos, ctx.workspaceId, ctx.routes);
  const phase = derivePhase(state);
  return { phase, activeTools: toolsForPhase(phase, state.route), instructions: buildSystemPrompt(state, ctx.routes) };
}

export async function runAgentStream(ctx: AgentContext, messages: UIMessage[], model: LanguageModel) {
  const tools = buildTools(ctx);
  const initial = await railsFor(ctx);

  const result = streamText({
    model,
    instructions: initial.instructions,
    // Belt and braces with sanitizeHistory: a dangling tool call must never break a turn.
    messages: await convertToModelMessages(messages, { tools, ignoreIncompleteToolCalls: true }),
    tools,
    activeTools: initial.activeTools,
    stopWhen: isStepCount(MAX_STEPS),
    // Build steps depend on each other (the landing page needs the finished ads), so one tool call per step.
    providerOptions: { anthropic: { disableParallelToolUse: true } },
    prepareStep: async () => {
      const { activeTools, instructions } = await railsFor(ctx);
      return { activeTools, instructions };
    },
  });
  return { result, tools };
}

/** Streams the turn to the browser and persists the full conversation when it ends. */
export async function runAgent(
  ctx: AgentContext,
  messages: UIMessage[],
  model: LanguageModel,
  opts: { waitUntil?: (p: Promise<unknown>) => void } = {},
): Promise<Response> {
  const { result, tools } = await runAgentStream(ctx, messages, model);
  // Keep the turn running even if the browser disconnects mid-stream; on Vercel, waitUntil (Next's after())
  // keeps the function alive until it finishes so tool side effects (ads, pages) complete.
  const drained = Promise.resolve(result.consumeStream());
  if (opts.waitUntil) opts.waitUntil(drained);
  else void drained;

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      tools,
      originalMessages: messages,
      // Server-generated ids are sent to the browser, so the message the browser sends back (e.g. an
      // answered askUser) has the same id as the stored one — required by mergeIncoming.
      generateMessageId: createMessageId,
      onEnd: async ({ messages: all }) => {
        await ctx.repos.messages.save(ctx.workspaceId, all);
      },
      onError: (err) => {
        console.error("[agent] stream error", err);
        return "Sorry — I hit a problem on my side. Tap retry and I'll pick up where we left off.";
      },
    }),
  });
}
