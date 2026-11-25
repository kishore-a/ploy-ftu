import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { showThinking } from "./thinking";

const user: UIMessage = { id: "u", role: "user", parts: [{ type: "text", text: "ugmonk.com" }] };
const assistant = (parts: unknown[]): UIMessage => ({ id: "a", role: "assistant", parts: parts as UIMessage["parts"] });

describe("showThinking", () => {
  it("is off when idle", () => {
    expect(showThinking([user], false)).toBe(false);
  });

  it("shows right after the user sends", () => {
    expect(showThinking([user], true)).toBe(true);
  });

  it("shows while the reply has started but nothing visible has arrived (step-start / empty reasoning)", () => {
    expect(showThinking([user, assistant([{ type: "step-start" }, { type: "reasoning", text: "" }])], true)).toBe(true);
  });

  it("shows between steps, after a tool finished and before the next thing appears", () => {
    expect(showThinking([user, assistant([{ type: "tool-researchWebsite", state: "output-available", output: { ok: true } }])], true)).toBe(true);
  });

  it("hides while text is streaming or a tool shows its own progress row", () => {
    expect(showThinking([user, assistant([{ type: "text", text: "I think…" }])], true)).toBe(false);
    expect(showThinking([user, assistant([{ type: "tool-researchWebsite", state: "input-available" }])], true)).toBe(false);
  });
});
