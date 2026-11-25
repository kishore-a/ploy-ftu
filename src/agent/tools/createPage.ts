import { z } from "zod";
import { slugify } from "@/domain/text";
import { loadWorkspaceState } from "@/db/state";
import { PAGE_KIND_FOR, PageContent, PageKind, type PageSection } from "@/lib/schemas";
import { defineTool, ToolError } from "../defineTool";

export const createPage = defineTool({
  name: "createPage",
  description:
    "Create the user's page as structured sections; it is rendered with their brand colours, fonts and logo. Use the kind that matches what you are building.",
  inputSchema: z.object({ kind: PageKind, content: PageContent }),
  async run({ kind, content }, ctx) {
    const state = await loadWorkspaceState(ctx.repos, ctx.workspaceId, ctx.routes);
    if (!state.route || !state.businessName) throw new ToolError("invalid", "Choose a goal before building a page.");
    const expected = PAGE_KIND_FOR[state.route.firstWin];
    if (kind !== expected) throw new ToolError("invalid", `This goal needs a "${expected}" page, not "${kind}".`);
    if (kind === "comparison" && !content.sections.some((s) => s.type === "comparison")) {
      throw new ToolError("invalid", "A comparison page needs a comparison section with sourced rows.");
    }

    const [ads, brand] = await Promise.all([ctx.repos.assets.listByWorkspace(ctx.workspaceId), ctx.repos.brands.get(ctx.workspaceId)]);

    // Only images we generated or scraped from their own site may appear on a published page;
    // anything else the model wrote is replaced (hero) or dropped (gallery).
    // Scraped product photos only count for shops (on SaaS sites those images are often logos/icons).
    const productPhotos = state.persona === "shop" ? (brand?.products.flatMap((p) => (p.imageUrl ? [p.imageUrl] : [])) ?? []) : [];
    const allowed = new Set([...ads.map((a) => a.publicUrl), ...productPhotos]);
    const heroImage = ads[0]?.publicUrl ?? productPhotos[0];
    let sections: PageSection[] = content.sections.flatMap((s): PageSection[] => {
      if (s.type === "hero") {
        const imageUrl = s.imageUrl && allowed.has(s.imageUrl) ? s.imageUrl : heroImage;
        return [{ ...s, imageUrl }];
      }
      if (s.type === "gallery") {
        const imageUrls = s.imageUrls.filter((u) => allowed.has(u));
        return imageUrls.length ? [{ ...s, imageUrls }] : [];
      }
      return [s];
    });
    if (kind === "landing" && ads.length && !sections.some((s) => s.type === "gallery")) {
      const gallery: PageSection = { type: "gallery", imageUrls: ads.slice(0, 6).map((a) => a.publicUrl) };
      sections = [sections[0], gallery, ...sections.slice(1)].slice(0, 8);
    }

    const page = await ctx.repos.pages.upsertDraft(ctx.workspaceId, kind, { sections }, slugify(state.businessName));
    await ctx.repos.events.track({
      workspaceId: ctx.workspaceId,
      name: "first_win.shown",
      props: { kind, persona: state.persona, goalId: state.goalId },
    });
    return { pageId: page.id, slug: page.slug, kind, previewUrl: `/s/${page.slug}?preview=1`, sectionCount: sections.length };
  },
});
