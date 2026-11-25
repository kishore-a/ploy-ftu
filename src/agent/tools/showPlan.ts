import { z } from "zod";
import { extractUrl, normalizeDomain } from "@/domain/text";
import { loadWorkspaceState } from "@/db/state";
import type { Primitive } from "@/lib/schemas";
import { defineTool, ToolError } from "../defineTool";

type PlanItem = { label: string; primitive: Primitive };

const FIRST_WIN_DONE: Record<string, (n: number) => PlanItem> = {
  ads: (n) => ({ label: `${n} on-brand ad${n === 1 ? "" : "s"} created`, primitive: "Ads" }),
  comparison: () => ({ label: "Competitor comparison page built", primitive: "Ploybooks" }),
  site: () => ({ label: "Website built", primitive: "Sites" }),
};

/** Ends the onboarding: what's done, what's next (from the route), and the value-anchored upgrade offer. */
export const showPlan = defineTool({
  name: "showPlan",
  description: "Show the user's growth plan: what's done, the next steps in Ploy, and the upgrade offer tied to what they just built.",
  inputSchema: z.object({}),
  async run(_input, ctx) {
    const state = await loadWorkspaceState(ctx.repos, ctx.workspaceId, ctx.routes);
    if (!state.route) throw new ToolError("invalid", "No goal chosen yet.");
    const [page, ads, ws] = await Promise.all([
      ctx.repos.pages.getByWorkspace(ctx.workspaceId),
      ctx.repos.assets.listByWorkspace(ctx.workspaceId),
      ctx.repos.workspaces.get(ctx.workspaceId),
    ]);
    // Their own domain (from the site they gave us) for the "see it on your domain" upgrade preview.
    const domain = ws?.input && extractUrl(ws.input) ? normalizeDomain(ws.input) : null;

    const done: PlanItem[] = [{ label: "Brand guidelines saved", primitive: "Brand" }];
    if (state.persona !== "content") done.push(FIRST_WIN_DONE[state.route.firstWin](ads.length));
    if (page?.publishedAt) done.push({ label: `Page live at /s/${page.slug}`, primitive: "Sites" });

    await ctx.repos.workspaces.update(ctx.workspaceId, { planShown: true });
    await ctx.repos.events.track({
      workspaceId: ctx.workspaceId,
      name: "upgrade.shown",
      props: { persona: state.persona, goalId: state.goalId, variant: state.route.variant },
    });
    return { done, next: state.route.nextSteps, offer: state.route.upgradeOffer, liveUrl: page?.publishedAt ? `/s/${page.slug}` : null, domain, slug: page?.slug ?? null };
  },
});
