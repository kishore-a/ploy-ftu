import { describe, expect, it, vi } from "vitest";
import { computeFunnel } from "@/domain/funnel";
import { derivePhase } from "@/domain/phases";
import { loadWorkspaceState } from "@/db/state";
import type { PageContent } from "@/lib/schemas";
import { createMockServices } from "@/services/mock";
import { ProviderError, type Services } from "@/services/types";
import type { AgentContext } from "../context";
import { runTool } from "../defineTool";
import { makeTestContext } from "../testkit";
import { createPage } from "./createPage";
import { findCompetitor } from "./findCompetitor";
import { generateAds } from "./generateAds";
import { publishPage } from "./publishPage";
import { researchWebsite } from "./researchWebsite";
import { saveProfile } from "./saveProfile";
import { setGoal } from "./setGoal";
import { showPlan } from "./showPlan";

async function shopInBuild(overrides: Partial<Services> = {}): Promise<AgentContext> {
  const ctx = await makeTestContext(overrides);
  await runTool(researchWebsite, { url: "mayascandles.com" }, ctx);
  await runTool(saveProfile, { businessName: "Maya's Candles", persona: "shop", oneLiner: "Candles", inferred: ["persona"], asked: [] }, ctx);
  await runTool(setGoal, { goalId: "more_sales" }, ctx);
  return ctx;
}

const adsInput = { headline: "Hand-poured. Gift-ready.", angles: ["gift", "quality", "seasonal"] };
const landing: PageContent = {
  sections: [
    { type: "hero", headline: "Hand-poured. Gift-ready.", subheadline: "Soy candles", ctaLabel: "Shop" },
    { type: "cta", headline: "Treat someone", buttonLabel: "Shop now" },
  ],
};

describe("generateAds", () => {
  it("makes 3 ads from the real product photo and stores them durably", async () => {
    const services = createMockServices();
    const generate = vi.spyOn(services.images, "generate");
    const copy = vi.spyOn(services.storage, "copyFromUrl");
    const ctx = await shopInBuild({ images: services.images, storage: services.storage });
    const out = await runTool(generateAds, adsInput, ctx);
    expect(out).toMatchObject({ ok: true, failed: 0 });
    expect((out as unknown as { images: unknown[] }).images).toHaveLength(3);
    expect(generate.mock.calls[0][0].referenceImageUrl).toContain("Amber+Woods");
    // Storage paths are public (they appear on published pages): they must never contain the workspace id.
    expect(copy.mock.calls[0][1]).toMatch(/^ads\/[0-9a-f-]{36}\.png$/);
    expect(copy.mock.calls.every((c) => !c[1].includes(ctx.workspaceId))).toBe(true);
    expect(await ctx.repos.assets.listByWorkspace(ctx.workspaceId)).toHaveLength(3);
  });

  it("keeps the ads that worked when one generation fails", async () => {
    let n = 0;
    const ok = createMockServices().images;
    const ctx = await shopInBuild({
      images: { generate: async (i) => (++n === 2 ? Promise.reject(new ProviderError("upstream", "boom")) : ok.generate(i)) },
    });
    expect(await runTool(generateAds, adsInput, ctx)).toMatchObject({ ok: true, failed: 1 });
    expect(await ctx.repos.assets.listByWorkspace(ctx.workspaceId)).toHaveLength(2);
  });

  it("fails clearly when every generation fails", async () => {
    const ctx = await shopInBuild({ images: { generate: async () => { throw new ProviderError("upstream", "down"); } } });
    expect(await runTool(generateAds, adsInput, ctx)).toMatchObject({ ok: false, reason: "images_failed" });
  });

  it("a retry after a partial failure only tops up to 3 ads", async () => {
    let n = 0;
    const ok = createMockServices().images;
    const ctx = await shopInBuild({
      images: { generate: async (i) => (++n === 2 ? Promise.reject(new ProviderError("upstream", "boom")) : ok.generate(i)) },
    });
    await runTool(generateAds, adsInput, ctx);
    const retry = await runTool(generateAds, adsInput, ctx);
    expect((retry as unknown as { images: unknown[] }).images).toHaveLength(1);
    expect(await ctx.repos.assets.listByWorkspace(ctx.workspaceId)).toHaveLength(3);
  });

  it("two simultaneous calls never exceed 3 ads", async () => {
    const ctx = await shopInBuild();
    const [a, b] = await Promise.all([runTool(generateAds, adsInput, ctx), runTool(generateAds, adsInput, ctx)]);
    expect([a, b].filter((r) => r.ok === false)).toHaveLength(1);
    expect(await ctx.repos.assets.listByWorkspace(ctx.workspaceId)).toHaveLength(3);
  });

  it("refuses a second batch (3 images per workspace)", async () => {
    const ctx = await shopInBuild();
    await runTool(generateAds, adsInput, ctx);
    expect(await runTool(generateAds, adsInput, ctx)).toMatchObject({ ok: false, reason: "limit_reached" });
  });

  it("reports progress as images finish", async () => {
    const ctx = await shopInBuild();
    const progress: unknown[] = [];
    await runTool(generateAds, adsInput, ctx, (p) => progress.push(p));
    expect(progress.at(-1)).toMatchObject({ done: 3, total: 3 });
  });
});

describe("createPage", () => {
  it("rejects a page kind that doesn't match the route", async () => {
    const ctx = await shopInBuild();
    expect(await runTool(createPage, { kind: "comparison", content: landing }, ctx)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("adds the ad images to the landing page and moves to launch", async () => {
    const ctx = await shopInBuild();
    await runTool(generateAds, adsInput, ctx);
    const out = await runTool(createPage, { kind: "landing", content: landing }, ctx);
    expect(out).toMatchObject({ ok: true, slug: "mayas-candles" });
    const page = await ctx.repos.pages.getByWorkspace(ctx.workspaceId);
    const gallery = page!.content.sections.find((s) => s.type === "gallery");
    expect(gallery && "imageUrls" in gallery ? gallery.imageUrls : []).toHaveLength(3);
    expect(derivePhase(await loadWorkspaceState(ctx.repos, ctx.workspaceId))).toBe("launch");
  });

  it("fills an empty hero image with the first ad, else a real product photo", async () => {
    const ctx = await shopInBuild();
    await runTool(createPage, { kind: "landing", content: landing }, ctx);
    let hero = (await ctx.repos.pages.getByWorkspace(ctx.workspaceId))!.content.sections[0];
    expect(hero.type === "hero" && hero.imageUrl).toContain("Amber+Woods"); // no ads yet → product photo

    await runTool(generateAds, adsInput, ctx);
    await runTool(createPage, { kind: "landing", content: landing }, ctx);
    hero = (await ctx.repos.pages.getByWorkspace(ctx.workspaceId))!.content.sections[0];
    const firstAd = (await ctx.repos.assets.listByWorkspace(ctx.workspaceId))[0].publicUrl;
    expect(hero.type === "hero" && hero.imageUrl).toBe(firstAd);
  });

  it("does not use scraped 'product' images as a SaaS hero (they're often logos/icons)", async () => {
    const ctx = await makeTestContext({
      research: {
        scrape: async (url) => ({
          ...(await createMockServices().research.scrape(url)),
          products: [{ name: "Starter Plan", imageUrl: "https://saas.example/icon.png" }],
          signals: { hasCart: false, hasPricingTiers: true, hasBookDemo: true, hasAddressOrPhone: false },
        }),
      },
    });
    await runTool(researchWebsite, { url: "paysimple.io" }, ctx);
    await runTool(saveProfile, { businessName: "PaySimple", persona: "saas", oneLiner: "Invoicing", inferred: [], asked: [] }, ctx);
    await runTool(setGoal, { goalId: "more_signups" }, ctx);
    await runTool(createPage, { kind: "site", content: landing }, ctx);
    const hero = (await ctx.repos.pages.getByWorkspace(ctx.workspaceId))!.content.sections[0];
    expect(hero.type === "hero" && hero.imageUrl).toBeFalsy();
  });

  it("drops image URLs the model invented (only our ads or scraped product photos are allowed)", async () => {
    const ctx = await shopInBuild();
    const content: PageContent = {
      sections: [
        { type: "hero", headline: "Hi", subheadline: "There", ctaLabel: "Go", imageUrl: "https://evil.example/tracker.png" },
        { type: "gallery", imageUrls: ["https://evil.example/a.png"] },
        { type: "cta", headline: "Go", buttonLabel: "Go" },
      ],
    };
    await runTool(createPage, { kind: "landing", content }, ctx);
    const page = (await ctx.repos.pages.getByWorkspace(ctx.workspaceId))!;
    expect(JSON.stringify(page.content)).not.toContain("evil.example");
    expect(page.content.sections.some((s) => s.type === "gallery")).toBe(false);
  });

  it("requires a sourced comparison section on comparison pages", async () => {
    const ctx = await makeTestContext();
    await runTool(saveProfile, { businessName: "PaySimple", persona: "saas", oneLiner: "Invoicing", inferred: [], asked: [] }, ctx);
    await runTool(setGoal, { goalId: "win_competitor" }, ctx);
    expect(await runTool(createPage, { kind: "comparison", content: landing }, ctx)).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("findCompetitor", () => {
  it("returns a competitor with a capped excerpt", async () => {
    const ctx = await makeTestContext();
    await runTool(saveProfile, { businessName: "PaySimple", persona: "saas", oneLiner: "Invoicing", inferred: [], asked: [] }, ctx);
    const out = await runTool(findCompetitor, {}, ctx);
    expect(out).toMatchObject({ ok: true, name: "FreshBooks" });
  });
});

describe("publishPage + showPlan", () => {
  it("publishes once, then the plan ends the onboarding with the route's offer", async () => {
    const ctx = await shopInBuild();
    await ctx.repos.events.track({ workspaceId: ctx.workspaceId, name: "ftu.opened" }); // the funnel counts runs that opened
    await runTool(createPage, { kind: "landing", content: landing }, ctx);
    const first = await runTool(publishPage, {}, ctx);
    const second = await runTool(publishPage, {}, ctx);
    expect(first).toMatchObject({ ok: true, url: "/s/mayas-candles" });
    expect(second).toMatchObject({ ok: true, url: "/s/mayas-candles" });

    const plan = await runTool(showPlan, {}, ctx);
    expect(plan).toMatchObject({ ok: true, offer: { headline: "Launch these 3 ads to ~10k people like your customers", price: "$50/mo" } });
    // The upgrade preview shows their page on their own domain (from the site they gave us).
    expect(plan).toMatchObject({ domain: "mayascandles.com" });
    expect((plan as { next: unknown[] }).next).toHaveLength(3);
    expect(derivePhase(await loadWorkspaceState(ctx.repos, ctx.workspaceId))).toBe("done");

    const events = (await ctx.repos.events.list()).map((e) => e.name);
    expect(events.filter((n) => n === "published")).toHaveLength(1);
    expect(computeFunnel((await ctx.repos.events.list()).map((e) => ({ workspaceId: e.workspaceId, name: e.name })))
      .find((r) => r.step === "upgrade.shown")?.workspaces).toBe(1);
  });

  it("can't publish before a page exists", async () => {
    const ctx = await shopInBuild();
    expect(await runTool(publishPage, {}, ctx)).toMatchObject({ ok: false, reason: "invalid" });
  });
});
