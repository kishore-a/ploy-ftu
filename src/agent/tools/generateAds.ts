import { z } from "zod";
import type { Brand } from "@/lib/schemas";
import { defineTool, ToolError } from "../defineTool";

export const MAX_ADS_PER_WORKSPACE = 3;

function adPrompt(brand: Brand, productName: string | undefined, headline: string, angle: string): string {
  const palette = [brand.colors.primary, brand.colors.secondary, brand.colors.accent].filter(Boolean).join(", ");
  return [
    `A scroll-stopping Instagram ad for ${brand.businessName}${productName ? `, featuring the product "${productName}" exactly as in the reference photo` : ""}.`,
    `Creative angle: ${angle}.`,
    `Render this headline as large, crisp, correctly spelled text: "${headline}".`,
    `Brand colours: ${palette}.${brand.tone ? ` Mood: ${brand.tone}.` : ""}`,
    "Clean premium composition, product as hero, generous negative space, no extra text, no watermarks.",
  ].join(" ");
}

export const generateAds = defineTool({
  name: "generateAds",
  description:
    "Create 3 on-brand ad images (4:5) using the user's real product photo when available. Each angle becomes one ad. The images are saved and shown to the user.",
  inputSchema: z.object({
    headline: z.string().min(2).max(60).describe("One short headline in their brand voice, ≤ 8 words"),
    angles: z.array(z.string().min(2).max(80)).length(3).describe("3 different creative angles, e.g. 'gift for her', 'small-batch quality', 'cosy winter evenings'"),
    productName: z.string().max(120).optional().describe("Which of their products to feature (from research)"),
  }),
  timeoutMs: 150_000,
  async run({ headline, angles, productName }, ctx, report) {
    const existing = await ctx.repos.assets.listByWorkspace(ctx.workspaceId);
    if (existing.length >= MAX_ADS_PER_WORKSPACE) {
      throw new ToolError("limit_reached", "This workspace already has its 3 free ads.");
    }
    const brand = await ctx.repos.brands.get(ctx.workspaceId);
    if (!brand) throw new ToolError("invalid", "No brand saved yet.");

    // Only ever use photos we scraped from their own site (never a URL the model invents).
    const withPhoto = brand.products.filter((p) => p.imageUrl);
    const product = withPhoto.find((p) => p.name.toLowerCase() === productName?.toLowerCase()) ?? withPhoto[0];

    let done = 0;
    report({ done, total: angles.length });
    const results = await Promise.allSettled(
      angles.map(async (angle, i) => {
        const prompt = adPrompt(brand, product?.name ?? productName, headline, angle);
        const generated = await ctx.services.images.generate({ prompt, referenceImageUrl: product?.imageUrl, aspectRatio: "4:5" });
        // fal URLs expire: copy the bytes to our own storage before saving.
        const stored = await ctx.services.storage.copyFromUrl(generated.url, `ws/${ctx.workspaceId}/ad-${i + 1}-${Date.now()}.png`);
        await ctx.repos.assets.add({ workspaceId: ctx.workspaceId, kind: "ad_image", storagePath: stored.path, publicUrl: stored.publicUrl, prompt });
        report({ done: ++done, total: angles.length });
        return { url: stored.publicUrl, angle };
      }),
    );

    const images = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const failed = results.length - images.length;
    if (!images.length) throw new ToolError("images_failed", "The image generator didn't return any ads this time.");
    return { images, failed, headline, businessName: brand.businessName, logoUrl: brand.logoUrl, usedProductPhoto: Boolean(product) };
  },
});
