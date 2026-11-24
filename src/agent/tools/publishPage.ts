import { z } from "zod";
import { defineTool, ToolError } from "../defineTool";

export const publishPage = defineTool({
  name: "publishPage",
  description: "Publish the user's page to a live public URL. Only call when the user asks to publish.",
  inputSchema: z.object({}),
  async run(_input, ctx) {
    const page = await ctx.repos.pages.getByWorkspace(ctx.workspaceId);
    if (!page) throw new ToolError("invalid", "There's no page to publish yet.");
    const wasLive = Boolean(page.publishedAt);
    const live = await ctx.repos.pages.publish(page.id);
    if (!wasLive) {
      await ctx.repos.events.track({ workspaceId: ctx.workspaceId, name: "published", props: { kind: live.kind } });
    }
    return { url: `/s/${live.slug}`, slug: live.slug, publishedAt: live.publishedAt };
  },
});
