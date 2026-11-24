/**
 * The "rails" of the agent.
 *
 * The phase is never chosen by the LLM. It is derived from what is saved in the database,
 * and each phase exposes a fixed list of tools. That keeps the conversation AI-driven
 * (the model decides what to say and which tool to call) while guaranteeing the order
 * research → goal → build → launch → done.
 */
import type { Persona, Route } from "@/lib/schemas";

export type Phase = "research" | "goal" | "build" | "launch" | "done";

export type ToolName =
  | "researchWebsite"
  | "saveProfile"
  | "askUser"
  | "setGoal"
  | "findCompetitor"
  | "generateAds"
  | "createPage"
  | "publishPage"
  | "showPlan";

export type WorkspaceState = {
  persona: Persona | null;
  businessName: string | null;
  goalId: string | null;
  route: Route | null;
  page: { id: string; publishedAt: string | null } | null;
  planShown: boolean;
};

export function derivePhase(s: WorkspaceState): Phase {
  if (!s.persona || !s.businessName) return "research";
  if (!s.route) return "goal";
  // Content persona is routing-only in v1: no page to build, straight to the plan.
  if (s.persona === "content") return s.planShown ? "done" : "launch";
  if (!s.page) return "build";
  if (!s.page.publishedAt || !s.planShown) return "launch";
  return "done";
}

const BUILD_TOOLS: Record<Route["firstWin"], ToolName[]> = {
  ads: ["generateAds", "createPage", "askUser"],
  comparison: ["findCompetitor", "createPage", "askUser"],
  site: ["createPage", "askUser"],
};

export function toolsForPhase(phase: Phase, route: Route | null): ToolName[] {
  switch (phase) {
    case "research":
      return ["researchWebsite", "saveProfile", "askUser"];
    case "goal":
      return ["askUser", "setGoal", "saveProfile"];
    case "build":
      return route ? BUILD_TOOLS[route.firstWin] : ["askUser"];
    case "launch":
      return ["publishPage", "showPlan"];
    case "done":
      return [];
  }
}
