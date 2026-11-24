import { z } from "zod";
import { goalOptionsFor, pickRoute } from "@/domain/routing";
import { defineTool, ToolError } from "../defineTool";

export const setGoal = defineTool({
  name: "setGoal",
  description: "Record the user's 30-day goal (one of the offered goal ids). This decides what you build next.",
  inputSchema: z.object({ goalId: z.string().describe("The id of the goal option the user picked") }),
  async run({ goalId }, ctx) {
    const ws = await ctx.repos.workspaces.get(ctx.workspaceId);
    if (!ws?.persona) throw new ToolError("invalid", "Save the profile before choosing a goal.");
    const route = pickRoute(ctx.routes, ws.persona, goalId);
    if (!route) {
      const valid = goalOptionsFor(ctx.routes, ws.persona).map((o) => o.id).join(", ");
      throw new ToolError("invalid", `Unknown goal "${goalId}". Valid goals: ${valid}.`);
    }
    await ctx.repos.workspaces.update(ctx.workspaceId, { goalId: route.goalId, routeVariant: route.variant });
    await ctx.repos.events.track({
      workspaceId: ctx.workspaceId,
      name: "goal.chosen",
      props: { persona: ws.persona, goalId: route.goalId, variant: route.variant, firstWin: route.firstWin },
    });
    return { goalLabel: route.goalLabel, firstWin: route.firstWin };
  },
});
