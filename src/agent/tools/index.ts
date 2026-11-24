import type { Tool } from "ai";
import type { ToolName } from "@/domain/phases";
import type { AgentContext } from "../context";
import { toAiTool, type ToolSpec } from "../defineTool";
import { askUserTool } from "./askUser";
import { createPage } from "./createPage";
import { findCompetitor } from "./findCompetitor";
import { generateAds } from "./generateAds";
import { publishPage } from "./publishPage";
import { researchWebsite } from "./researchWebsite";
import { saveProfile } from "./saveProfile";
import { setGoal } from "./setGoal";
import { showPlan } from "./showPlan";

/** Server-executed tools. Adding a tool = write its spec and list it here (+ give it a phase in domain/phases.ts). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SERVER_TOOLS: ToolSpec<any, any>[] = [
  researchWebsite,
  saveProfile,
  setGoal,
  findCompetitor,
  generateAds,
  createPage,
  publishPage,
  showPlan,
];

export type AgentTools = Partial<Record<ToolName, Tool>>;

export function buildTools(ctx: AgentContext): AgentTools {
  const tools: AgentTools = { askUser: askUserTool };
  for (const spec of SERVER_TOOLS) tools[spec.name] = toAiTool(spec, ctx);
  return tools;
}
