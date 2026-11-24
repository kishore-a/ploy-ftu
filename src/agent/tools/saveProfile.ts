import { z } from "zod";
import { goalOptionsFor } from "@/domain/routing";
import { Persona, type Source } from "@/lib/schemas";
import { mergeBrand } from "../brand";
import { defineTool } from "../defineTool";

const Field = z.enum(["businessName", "persona", "oneLiner", "audience", "tone", "contact"]);

export const saveProfile = defineTool({
  name: "saveProfile",
  description:
    "Save who the user is: business name, persona and a one-line description. Call as soon as you can infer them (after research, or from the user's description). List which fields you inferred vs. which the user told you.",
  inputSchema: z.object({
    businessName: z.string().min(1).max(120),
    persona: Persona.describe("shop = sells products online; saas = software/B2B; local = local service business; content = publisher/directory with many similar pages"),
    oneLiner: z.string().min(1).max(300).describe("What they sell and to whom, one sentence"),
    audience: z.string().max(200).optional(),
    tone: z.string().max(200).optional().describe("Brand voice in a few words, e.g. 'warm, handmade, giftable'"),
    contact: z
      .object({ phone: z.string().max(40).optional(), email: z.string().max(120).optional(), address: z.string().max(200).optional() })
      .optional(),
    suggestedColors: z
      .object({ primary: z.string().regex(/^#[0-9a-f]{6}$/i), accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional() })
      .optional()
      .describe("Only when no website colours were found: a fitting palette for this kind of business (e.g. calm teal for a dentist)"),
    inferred: z.array(Field).describe("Fields you guessed"),
    asked: z.array(Field).describe("Fields the user told you directly"),
  }),
  async run(input, ctx) {
    const sources: Record<string, Source> = {};
    for (const f of input.inferred) sources[f] = "inferred";
    for (const f of input.asked) sources[f] = "asked";

    const existing = await ctx.repos.brands.get(ctx.workspaceId);
    // Don't let a guessed name override the name read off their own site.
    const keepScrapedName = existing?.sources.businessName === "scraped" && !input.asked.includes("businessName");
    const businessName = keepScrapedName ? existing!.businessName : input.businessName;

    // An inferred palette only fills in when nothing real was scraped.
    const useSuggested = input.suggestedColors && existing?.sources.colors !== "scraped";
    const colors = useSuggested
      ? { primary: input.suggestedColors!.primary.toLowerCase(), accent: input.suggestedColors!.accent?.toLowerCase(), background: "#ffffff", text: "#111827" }
      : undefined;
    if (useSuggested) sources.colors = "inferred";

    await ctx.repos.brands.upsert(
      ctx.workspaceId,
      mergeBrand(
        existing,
        { businessName, oneLiner: input.oneLiner, audience: input.audience, tone: input.tone, contact: input.contact ?? existing?.contact, colors },
        sources,
      ),
    );
    // A persona change after a goal was chosen invalidates that goal.
    const ws = await ctx.repos.workspaces.get(ctx.workspaceId);
    const personaChanged = ws?.persona && ws.persona !== input.persona;
    await ctx.repos.workspaces.update(ctx.workspaceId, {
      businessName,
      persona: input.persona,
      ...(personaChanged ? { goalId: null, routeVariant: null } : {}),
    });
    await ctx.repos.events.track({ workspaceId: ctx.workspaceId, name: "profile.confirmed", props: { persona: input.persona } });

    return { businessName, persona: input.persona, goalOptions: goalOptionsFor(ctx.routes, input.persona) };
  },
});
