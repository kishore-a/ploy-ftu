/**
 * DEV/TEST ONLY: a rule-based stand-in for the LLM, used when no AI Gateway key is configured.
 * It reads the phase from the system prompt and the last message, and emits the tool calls the real
 * agent is instructed to make — so the whole UI and every tool can be exercised without credits.
 * It is deliberately dumb; the real behaviour comes from the LLM + prompt.ts.
 */
import { MockLanguageModelV4 } from "ai/test";
import { extractUrl } from "@/domain/text";

type PromptMsg = { role: string; content: unknown };
type Step = { tool: string; input: unknown } | { text: string };

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

function lastToolResult(prompt: PromptMsg[]): { toolName: string; value: Record<string, unknown> } | null {
  const last = prompt.at(-1);
  if (last?.role !== "tool" || !Array.isArray(last.content)) return null;
  const part = last.content.at(-1) as { toolName: string; output?: { value?: unknown } };
  return { toolName: part.toolName, value: (part.output?.value ?? {}) as Record<string, unknown> };
}

function lastUserText(prompt: PromptMsg[]): string {
  const user = [...prompt].reverse().find((m) => m.role === "user");
  if (!user || !Array.isArray(user.content)) return "";
  return user.content.map((p: { type: string; text?: string }) => (p.type === "text" ? p.text : "")).join(" ");
}

function decide(prompt: PromptMsg[]): Step {
  const system = String(prompt.find((m) => m.role === "system")?.content ?? "");
  const phase = /PHASE: (\w+)/.exec(system)?.[1];
  const result = lastToolResult(prompt);
  // A typed answer to askUser counts as what the user said.
  const text = result?.toolName === "askUser" && typeof result.value.text === "string" ? result.value.text : lastUserText(prompt);

  if (phase === "research") {
    if (result?.toolName === "researchWebsite" && result.value.ok) {
      const s = result.value.signals as Record<string, boolean>;
      const persona = s.hasCart ? "shop" : s.hasPricingTiers || s.hasBookDemo ? "saas" : s.hasAddressOrPhone ? "local" : "shop";
      return { tool: "saveProfile", input: { businessName: result.value.businessName, persona, oneLiner: result.value.oneLiner || "A growing business", inferred: ["persona"], asked: [] } };
    }
    if (result?.toolName === "researchWebsite") {
      return { tool: "askUser", input: { question: "I couldn't read that site. What do you sell, and to whom?", options: [], allowFreeText: true } };
    }
    const url = extractUrl(text);
    if (url && !result) return { tool: "researchWebsite", input: { url } };
    if (/clinic|dent|salon|restaurant|plumb|cafe|studio|shop|sell|software|app/i.test(text)) {
      const name = /I run ([^,.]+)/i.exec(text)?.[1]?.replace(/^an? /i, "").trim() ?? "Your business";
      const persona = /software|app|saas/i.test(text) ? "saas" : /sell|shop|store/i.test(text) ? "shop" : "local";
      return { tool: "saveProfile", input: { businessName: name, persona, oneLiner: text.slice(0, 200), inferred: ["persona"], asked: ["businessName", "oneLiner"], suggestedColors: { primary: "#0e7490", accent: "#67e8f9" } } };
    }
    return { text: "Hi! Paste your website, or tell me in one line what your business does." };
  }

  if (phase === "goal") {
    if (result?.toolName === "askUser" && result.value.id) return { tool: "setGoal", input: { goalId: result.value.id } };
    const options = [...system.matchAll(/\{ id: "([^"]+)", label: "([^"]+)" \}/g)].map((m) => ({ id: m[1], label: m[2] }));
    return { tool: "askUser", input: { question: "What matters most in the next 30 days?", options, allowFreeText: true } };
  }

  if (phase === "build") {
    if (result?.toolName === "createPage") return { text: "Your page is ready. Tap Publish to put it live." };
    if (system.includes("generateAds") && result?.toolName !== "generateAds") {
      return { tool: "generateAds", input: { headline: "Made for the moments that matter", angles: ["the perfect gift", "small-batch quality", "cosy evenings in"] } };
    }
    if (system.includes("findCompetitor") && result?.toolName !== "findCompetitor") return { tool: "findCompetitor", input: {} };
    const competitor = result?.toolName === "findCompetitor" ? String(result.value.name) : "Competitor";
    const kind = system.includes('kind "comparison"') ? "comparison" : system.includes('kind "landing"') ? "landing" : "site";
    const sections: unknown[] = [{ type: "hero", headline: kind === "comparison" ? `Why teams switch from ${competitor}` : "Welcome", subheadline: "Built by Ploy from what we learned about your business.", ctaLabel: "Get started" }];
    if (kind === "comparison") {
      sections.push({ type: "comparison", competitor, rows: [{ feature: "Pricing", us: "From $12/mo", them: "From $19/mo" }, { feature: "Setup", us: "Minutes", them: "—" }], sourceNote: `Based on public info from ${competitor}` });
    } else {
      sections.push({ type: "features", title: "What we offer", items: [{ title: "Quality", body: "Made with care." }, { title: "Service", body: "We're here to help." }] });
    }
    sections.push({ type: "cta", headline: "Ready when you are", buttonLabel: "Get started" });
    return { tool: "createPage", input: { kind, content: { sections } } };
  }

  if (phase === "launch") {
    if (result?.toolName === "publishPage") return { tool: "showPlan", input: {} };
    if (result?.toolName === "showPlan") return { text: "You're live! Here's your plan for the next 30 days." };
    if (system.includes("content/data-heavy")) return { tool: "showPlan", input: {} };
    if (system.includes("The page is live")) return { tool: "showPlan", input: {} };
    if (/publish/i.test(text)) return { tool: "publishPage", input: {} };
    return { text: "Your page is ready whenever you are. Tap Publish." };
  }

  return { text: "You're all set. Pick a next step from your plan whenever you're ready." };
}

function toStream(step: Step) {
  const parts: unknown[] = [{ type: "stream-start", warnings: [] }];
  if ("text" in step) {
    parts.push({ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: step.text }, { type: "text-end", id: "t" });
    parts.push({ type: "finish", usage, finishReason: { unified: "stop", raw: "stop" } });
  } else {
    parts.push({ type: "tool-call", toolCallId: `call_${Math.random().toString(36).slice(2, 10)}`, toolName: step.tool, input: JSON.stringify(step.input) });
    parts.push({ type: "finish", usage, finishReason: { unified: "tool-calls", raw: "tool_use" } });
  }
  return { stream: new ReadableStream({ start: (c) => { parts.forEach((p) => c.enqueue(p)); c.close(); } }) };
}

export function createScriptedModel() {
  return new MockLanguageModelV4({
    provider: "scripted",
    modelId: "scripted-dev-model",
    doStream: async (options) => toStream(decide(options.prompt as unknown as PromptMsg[])) as never,
  });
}
