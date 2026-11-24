import { z } from "zod";
import { defineTool, ToolError } from "../defineTool";

export const findCompetitor = defineTool({
  name: "findCompetitor",
  description:
    "Find the user's main competitor and read its public website text, so the comparison uses real facts. Pass a hint only if the user named a competitor.",
  inputSchema: z.object({ hint: z.string().max(80).optional().describe("Competitor name the user mentioned") }),
  timeoutMs: 30_000,
  async run({ hint }, ctx) {
    const [ws, brand] = await Promise.all([ctx.repos.workspaces.get(ctx.workspaceId), ctx.repos.brands.get(ctx.workspaceId)]);
    if (!ws?.businessName) throw new ToolError("invalid", "Save the profile first.");
    const competitor = await ctx.services.competitor.findCompetitor({
      businessName: ws.businessName,
      oneLiner: brand?.oneLiner ?? ws.businessName,
      ownUrl: ws.input ?? undefined,
      hint,
    });
    return { name: competitor.name, url: competitor.url, excerpt: competitor.excerpt.slice(0, 1500) };
  },
});
