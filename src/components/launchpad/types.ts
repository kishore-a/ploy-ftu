/**
 * Client-side view of agent tool parts. Output types are derived from the server tool specs
 * (type-only imports, erased at build time), so UI and tools can't drift apart.
 */
import type { ToolResult } from "@/agent/defineTool";
import type { createPage } from "@/agent/tools/createPage";
import type { findCompetitor } from "@/agent/tools/findCompetitor";
import type { generateAds } from "@/agent/tools/generateAds";
import type { publishPage } from "@/agent/tools/publishPage";
import type { researchWebsite } from "@/agent/tools/researchWebsite";
import type { saveProfile } from "@/agent/tools/saveProfile";
import type { setGoal } from "@/agent/tools/setGoal";
import type { showPlan } from "@/agent/tools/showPlan";
import type { AskUserInput, AskUserOutput } from "@/agent/tools/askUser";
import type { Persona } from "@/lib/schemas";

type Out<S extends { run: (...a: never[]) => Promise<Record<string, unknown>> }> = ToolResult<Awaited<ReturnType<S["run"]>>>;

export type ToolOutputs = {
  researchWebsite: Out<typeof researchWebsite>;
  saveProfile: Out<typeof saveProfile>;
  setGoal: Out<typeof setGoal>;
  findCompetitor: Out<typeof findCompetitor>;
  generateAds: Out<typeof generateAds>;
  createPage: Out<typeof createPage>;
  publishPage: Out<typeof publishPage>;
  showPlan: Out<typeof showPlan>;
  askUser: AskUserOutput;
};

export type ToolPart = {
  type: `tool-${string}`;
  toolCallId: string;
  state: "input-streaming" | "input-available" | "output-available" | "output-error" | string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  preliminary?: boolean;
};

export type AskPart = ToolPart & { input: AskUserInput };

export const isToolPart = (p: { type: string }): p is ToolPart => p.type.startsWith("tool-");
export const toolName = (p: ToolPart) => p.type.slice(5) as keyof ToolOutputs;

/** Preliminary progress yielded by long tools (see defineTool.toAiTool). */
export type Progress = { status: "working"; done?: number; total?: number };
export const isProgress = (o: unknown): o is Progress => !!o && (o as Progress).status === "working";

export const PERSONA_LABEL: Record<Persona, string> = {
  shop: "Online shop",
  saas: "B2B software",
  local: "Local business",
  content: "Content & directories",
};

export const FAILURE_COPY: Record<string, string> = {
  blocked: "That site blocks automated reading.",
  timeout: "That took too long to respond.",
  not_found: "I couldn't find that.",
  invalid: "That didn't quite work.",
  limit_reached: "You've used this demo's free generations.",
  busy: "Still working on the previous request.",
  images_failed: "The image generator didn't return any ads this time.",
  upstream: "A service we rely on had a hiccup.",
  error: "Something went wrong on our side.",
};
