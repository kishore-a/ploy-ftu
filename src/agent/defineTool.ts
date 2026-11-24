/**
 * One wrapper for every agent tool.
 *
 * - Tools are plain functions (`run(input, ctx, report)`), so they are unit-testable without an LLM.
 * - `runTool` never throws: success → { ok: true, ...output }, failure → { ok: false, reason, message }.
 *   The model reads ok:false and adapts (e.g. "I couldn't read your site — tell me what you sell").
 * - Every failure is tracked as a `tool.failed` event for the /admin page.
 * - `toAiTool` adapts a spec to the AI SDK as an async generator, so progress reports stream to the UI
 *   as preliminary tool results.
 */
import { tool, type Tool } from "ai";
import type { z } from "zod";
import type { ToolName } from "@/domain/phases";
import { ProviderError, withTimeout } from "@/services/types";
import type { AgentContext } from "./context";

export type ToolFailure = { ok: false; reason: string; message: string };
export type ToolResult<O> = ({ ok: true } & O) | ToolFailure;
export type Progress = Record<string, unknown>;

export type ToolSpec<I, O extends Record<string, unknown>> = {
  name: ToolName;
  description: string;
  inputSchema: z.ZodType<I>;
  timeoutMs?: number;
  run: (input: I, ctx: AgentContext, report: (p: Progress) => void) => Promise<O>;
};

const DEFAULT_TIMEOUT_MS = 60_000;

export function defineTool<I, O extends Record<string, unknown>>(spec: ToolSpec<I, O>): ToolSpec<I, O> {
  return spec;
}

/** Thrown inside a tool for expected, user-explainable failures (bad input, limits). */
export class ToolError extends Error {
  constructor(
    public readonly reason: string,
    message: string,
  ) {
    super(message);
  }
}

function toFailure(err: unknown): ToolFailure {
  if (err instanceof ProviderError) return { ok: false, reason: err.code, message: err.message };
  if (err instanceof ToolError) return { ok: false, reason: err.reason, message: err.message };
  console.error("[tool] unexpected error", err);
  return { ok: false, reason: "error", message: "Something went wrong on our side." };
}

export async function runTool<I, O extends Record<string, unknown>>(
  spec: ToolSpec<I, O>,
  input: NoInfer<I>,
  ctx: AgentContext,
  onProgress: (p: Progress) => void = () => {},
): Promise<ToolResult<O>> {
  const started = Date.now();
  try {
    const output = await withTimeout(spec.run(input, ctx, onProgress), spec.timeoutMs ?? DEFAULT_TIMEOUT_MS, spec.name);
    return { ok: true, ...output };
  } catch (err) {
    const failure = toFailure(err);
    await ctx.repos.events.track({
      workspaceId: ctx.workspaceId,
      name: "tool.failed",
      props: { tool: spec.name, reason: failure.reason, message: failure.message.slice(0, 200), ms: Date.now() - started },
    });
    return failure;
  }
}

/** Adapts a spec to an AI SDK tool. Progress reports are yielded as preliminary results; the last yield is final. */
export function toAiTool<I, O extends Record<string, unknown>>(spec: ToolSpec<I, O>, ctx: AgentContext): Tool {
  return tool({
    description: spec.description,
    inputSchema: spec.inputSchema,
    async *execute(input: I) {
      const queue: Progress[] = [];
      let wake: (() => void) | null = null;
      let finished = false;
      // `finished` must be set in the same callback that wakes the loop, or the loop can go back to sleep forever.
      const done = runTool(spec, input, ctx, (p) => {
        queue.push({ status: "working", ...p });
        wake?.();
      }).finally(() => {
        finished = true;
        wake?.();
      });

      while (true) {
        if (queue.length) {
          yield queue.shift()!;
        } else if (finished) {
          break;
        } else {
          await new Promise<void>((resolve) => (wake = resolve));
          wake = null;
        }
      }
      yield await done;
    },
  } as never) as Tool;
}
