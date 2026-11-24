/**
 * Integration test for the rails: a scripted mock LLM calls saveProfile in step 1;
 * step 2 of the SAME reply must be offered the goal-phase tools.
 */
import type { UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { runAgent, runAgentStream } from "./runAgent";
import { makeTestContext } from "./testkit";

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};

function streamOf(parts: unknown[]) {
  return {
    stream: new ReadableStream({
      start(c) {
        for (const p of parts) c.enqueue(p);
        c.close();
      },
    }),
  };
}

const toolCallStep = (toolName: string, input: unknown) =>
  streamOf([
    { type: "stream-start", warnings: [] },
    { type: "tool-call", toolCallId: `call-${toolName}`, toolName, input: JSON.stringify(input) },
    { type: "finish", usage, finishReason: { unified: "tool-calls", raw: "tool_use" } },
  ]);

const textStep = (text: string) =>
  streamOf([
    { type: "stream-start", warnings: [] },
    { type: "text-start", id: "t" },
    { type: "text-delta", id: "t", delta: text },
    { type: "text-end", id: "t" },
    { type: "finish", usage, finishReason: { unified: "stop", raw: "end_turn" } },
  ]);

const userSays = (text: string): UIMessage[] => [{ id: "u1", role: "user", parts: [{ type: "text", text }] }];
const toolNames = (call: { tools?: Array<{ name: string }> }) => (call.tools ?? []).map((t) => t.name).sort();

describe("runAgentStream rails", () => {
  it("unlocks goal tools within the same reply once the profile is saved", async () => {
    const ctx = await makeTestContext();
    const model = new MockLanguageModelV4({
      doStream: [
        toolCallStep("saveProfile", {
          businessName: "Bright Smiles", persona: "local", oneLiner: "Family dentist in Austin", inferred: ["persona"], asked: ["businessName"],
        }),
        textStep("Got it."),
      ] as never,
    });

    const { result } = await runAgentStream(ctx, userSays("No website yet — Bright Smiles, a family dentist in Austin"), model);
    await result.consumeStream();

    expect(toolNames(model.doStreamCalls[0] as never)).toEqual(["askUser", "researchWebsite", "saveProfile"]);
    expect(toolNames(model.doStreamCalls[1] as never)).toEqual(["askUser", "saveProfile", "setGoal"]);
  });

  it("goes from goal straight into build tools after setGoal", async () => {
    const ctx = await makeTestContext();
    await ctx.repos.workspaces.update(ctx.workspaceId, { persona: "shop", businessName: "Maya's Candles" });
    const model = new MockLanguageModelV4({ doStream: [toolCallStep("setGoal", { goalId: "more_sales" }), textStep("Making your ads.")] as never });

    const { result } = await runAgentStream(ctx, userSays("More sales"), model);
    await result.consumeStream();

    expect(toolNames(model.doStreamCalls[1] as never)).not.toContain("setGoal");
    expect(toolNames(model.doStreamCalls[1] as never)).toContain("askUser");
  });

  it("streams a server-generated message id and persists the reply under it (regression)", async () => {
    const ctx = await makeTestContext();
    const model = new MockLanguageModelV4({ doStream: [textStep("Hi! What's your website?")] as never });
    const res = await runAgent(ctx, userSays("hi"), model);
    const body = await res.text();
    const id = /"messageId":"(msg[^"]+)"/.exec(body)?.[1];
    expect(id).toBeTruthy();
    await new Promise((r) => setTimeout(r, 10));
    const stored = await ctx.repos.messages.load(ctx.workspaceId);
    expect(stored.at(-1)?.id).toBe(id);
  });

  it("asks the model for one tool call at a time (build steps depend on each other)", async () => {
    const ctx = await makeTestContext();
    const model = new MockLanguageModelV4({ doStream: [textStep("Hi")] as never });
    const { result } = await runAgentStream(ctx, userSays("hi"), model);
    await result.consumeStream();
    expect(model.doStreamCalls[0].providerOptions).toMatchObject({ anthropic: { disableParallelToolUse: true } });
  });

  it("puts the phase instructions in the system prompt", async () => {
    const ctx = await makeTestContext();
    const model = new MockLanguageModelV4({ doStream: [textStep("Hi! What's your website?")] as never });
    const { result } = await runAgentStream(ctx, userSays("hi"), model);
    await result.consumeStream();
    const prompt = JSON.stringify(model.doStreamCalls[0].prompt);
    expect(prompt).toContain("PHASE: research");
  });
});
