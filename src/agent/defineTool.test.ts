import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ProviderError } from "@/services/types";
import { defineTool, runTool, toAiTool } from "./defineTool";
import { makeTestContext } from "./testkit";

const echo = defineTool({
  name: "askUser",
  description: "test",
  inputSchema: z.object({ value: z.string() }),
  run: async ({ value }) => ({ echoed: value }),
});

describe("toAiTool", () => {
  it("streams progress then the final result, and terminates (regression: generator hang)", async () => {
    const ctx = await makeTestContext();
    const spec = defineTool({
      name: "generateAds", description: "t", inputSchema: z.object({}),
      run: async (_i, _c, report) => {
        report({ done: 1, total: 2 });
        await new Promise((r) => setTimeout(r, 5));
        report({ done: 2, total: 2 });
        return { finished: true };
      },
    });
    const execute = toAiTool(spec, ctx).execute as (i: unknown, o: unknown) => AsyncIterable<unknown>;
    const yields: unknown[] = [];
    for await (const y of execute({}, { toolCallId: "t1", messages: [] })) yields.push(y);
    expect(yields).toEqual([
      { status: "working", done: 1, total: 2 },
      { status: "working", done: 2, total: 2 },
      { ok: true, finished: true },
    ]);
  });

  it("yields exactly the final result for tools without progress", async () => {
    const ctx = await makeTestContext();
    const execute = toAiTool(echo, ctx).execute as (i: unknown, o: unknown) => AsyncIterable<unknown>;
    const yields: unknown[] = [];
    for await (const y of execute({ value: "x" }, { toolCallId: "t2", messages: [] })) yields.push(y);
    expect(yields).toEqual([{ ok: true, echoed: "x" }]);
  });
});

describe("runTool", () => {
  it("wraps a successful result in ok:true", async () => {
    const ctx = await makeTestContext();
    expect(await runTool(echo, { value: "hi" }, ctx)).toEqual({ ok: true, echoed: "hi" });
  });

  it("turns a thrown error into ok:false and tracks tool.failed", async () => {
    const ctx = await makeTestContext();
    const boom = defineTool({
      name: "researchWebsite",
      description: "test",
      inputSchema: z.object({}),
      run: async () => {
        throw new ProviderError("blocked", "site blocks bots");
      },
    });
    expect(await runTool(boom, {}, ctx)).toEqual({ ok: false, reason: "blocked", message: "site blocks bots" });
    const events = await ctx.repos.events.list();
    expect(events.filter((e) => e.name === "tool.failed")).toHaveLength(1);
    expect(events[0].props).toMatchObject({ tool: "researchWebsite", reason: "blocked" });
  });

  it("uses reason 'error' for unexpected errors without leaking internals", async () => {
    const ctx = await makeTestContext();
    const bug = defineTool({ name: "showPlan", description: "t", inputSchema: z.object({}), run: async () => {
      throw new TypeError("cannot read properties of undefined");
    } });
    expect(await runTool(bug, {}, ctx)).toEqual({ ok: false, reason: "error", message: "Something went wrong on our side." });
  });

  it("times out slow tools", async () => {
    const ctx = await makeTestContext();
    const slow = defineTool({ name: "generateAds", description: "t", inputSchema: z.object({}), timeoutMs: 20, run: () => new Promise<Record<string, unknown>>(() => {}) });
    expect(await runTool(slow, {}, ctx)).toMatchObject({ ok: false, reason: "timeout" });
  });

  it("forwards progress updates", async () => {
    const ctx = await makeTestContext();
    const progress: unknown[] = [];
    const steps = defineTool({
      name: "generateAds", description: "t", inputSchema: z.object({}),
      run: async (_i, _c, report) => {
        report({ done: 1, total: 2 });
        report({ done: 2, total: 2 });
        return { finished: true };
      },
    });
    await runTool(steps, {}, ctx, (p) => progress.push(p));
    expect(progress).toEqual([{ done: 1, total: 2 }, { done: 2, total: 2 }]);
  });
});
