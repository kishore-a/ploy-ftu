/**
 * Shared behaviour every Repos implementation must satisfy.
 * Run against memory repos always, and against Supabase when a test DB is configured.
 */
import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import type { Brand, PageContent } from "@/lib/schemas";
import { loadWorkspaceState } from "./state";
import type { Repos } from "./types";

const content: PageContent = {
  sections: [{ type: "hero", headline: "Hand-poured. Gift-ready.", subheadline: "Soy candles", ctaLabel: "Shop" }],
};
const brand: Brand = {
  businessName: "Maya's Candles",
  colors: { primary: "#2b1d14" },
  fonts: {},
  products: [],
  sources: { colors: "scraped" },
};

export function runRepoContract(name: string, makeRepos: () => Repos | Promise<Repos>) {
  describe(`Repos contract: ${name}`, () => {
    it("creates and reads a workspace", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-a", input: "mayascandles.com" });
      const got = await r.workspaces.get(ws.id);
      expect(got).toMatchObject({ id: ws.id, input: "mayascandles.com", persona: null, planShown: false });
    });

    it("finds a workspace only by its session hash, never by id", async () => {
      const r = await makeRepos();
      const hash = `hash-${Math.random()}`;
      const ws = await r.workspaces.create({ ipHash: "ip-s", sessionHash: hash });
      expect((await r.workspaces.getBySessionHash(hash))?.id).toBe(ws.id);
      expect(await r.workspaces.getBySessionHash(ws.id)).toBeNull();
    });

    it("updates a workspace", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-b" });
      const updated = await r.workspaces.update(ws.id, { persona: "shop", businessName: "Maya's Candles" });
      expect(updated).toMatchObject({ persona: "shop", businessName: "Maya's Candles" });
    });

    it("counts recent workspaces only for the same ip", async () => {
      const r = await makeRepos();
      const ip = `ip-count-${Math.random()}`;
      await r.workspaces.create({ ipHash: ip });
      await r.workspaces.create({ ipHash: ip });
      await r.workspaces.create({ ipHash: `${ip}-other` });
      expect(await r.workspaces.countRecentByIp(ip, 60 * 60 * 1000)).toBe(2);
    });

    it("upserts and reads a brand", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-c" });
      await r.brands.upsert(ws.id, brand);
      await r.brands.upsert(ws.id, { ...brand, tone: "warm" });
      expect(await r.brands.get(ws.id)).toMatchObject({ businessName: "Maya's Candles", tone: "warm" });
    });

    it("keeps one page per workspace across upserts", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-d" });
      const p1 = await r.pages.upsertDraft(ws.id, "site", content, "page-once");
      const p2 = await r.pages.upsertDraft(ws.id, "site", { sections: [...content.sections, { type: "cta", headline: "Go", buttonLabel: "Go" }] }, "page-once");
      expect(p2.id).toBe(p1.id);
      expect(p2.slug).toBe(p1.slug);
      expect((await r.pages.getByWorkspace(ws.id))?.content.sections).toHaveLength(2);
    });

    it("gives two businesses with the same name unique slugs", async () => {
      const r = await makeRepos();
      const base = `mayas-candles-${Math.floor(Math.random() * 1e6)}`;
      const a = await r.workspaces.create({ ipHash: "ip-e" });
      const b = await r.workspaces.create({ ipHash: "ip-e" });
      const pa = await r.pages.upsertDraft(a.id, "site", content, base);
      const pb = await r.pages.upsertDraft(b.id, "site", content, base);
      expect(pa.slug).toBe(base);
      expect(pb.slug).toBe(`${base}-2`);
      expect((await r.pages.getBySlug(pb.slug))?.workspaceId).toBe(b.id);
    });

    it("publishes idempotently", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-f" });
      const page = await r.pages.upsertDraft(ws.id, "site", content, `pub-${Math.random().toString(36).slice(2, 8)}`);
      const first = await r.pages.publish(page.id);
      const second = await r.pages.publish(page.id);
      expect(first.publishedAt).toBeTruthy();
      expect(second.publishedAt).toBe(first.publishedAt);
    });

    it("stores assets per workspace", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-g" });
      await r.assets.add({ workspaceId: ws.id, kind: "ad_image", storagePath: "ws/x/ad-1.png", publicUrl: "https://cdn/x.png", prompt: "p" });
      expect(await r.assets.listByWorkspace(ws.id)).toHaveLength(1);
    });

    it("round-trips chat messages", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-h" });
      const msgs: UIMessage[] = [{ id: "m1", role: "user", parts: [{ type: "text", text: "mayascandles.com" }] }];
      await r.messages.save(ws.id, msgs);
      await r.messages.save(ws.id, msgs);
      expect(await r.messages.load(ws.id)).toEqual(msgs);
    });

    it("returns null from the scrape cache once entries are too old", async () => {
      const r = await makeRepos();
      const domain = `cache-${Math.random()}.com`;
      await r.scrapeCache.put(domain, { businessName: "X" });
      expect(await r.scrapeCache.get(domain, 60_000)).toEqual({ businessName: "X" });
      await new Promise((res) => setTimeout(res, 5));
      expect(await r.scrapeCache.get(domain, 1)).toBeNull();
    });

    it("tracks and lists events", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-i" });
      await r.events.track({ workspaceId: ws.id, name: "ftu.opened" });
      const events = await r.events.list(60_000);
      expect(events.some((e) => e.workspaceId === ws.id && e.name === "ftu.opened")).toBe(true);
    });

    it("has seeded routes", async () => {
      const r = await makeRepos();
      const routes = await r.routes.listActive();
      expect(routes.length).toBeGreaterThanOrEqual(10);
    });

    it("loadWorkspaceState reflects profile, route and page", async () => {
      const r = await makeRepos();
      const ws = await r.workspaces.create({ ipHash: "ip-j" });
      await r.workspaces.update(ws.id, { persona: "shop", businessName: "Maya's Candles", goalId: "more_sales", routeVariant: "a" });
      let state = await loadWorkspaceState(r, ws.id);
      expect(state.route?.firstWin).toBe("ads");
      expect(state.page).toBeNull();
      await r.pages.upsertDraft(ws.id, "landing", content, `state-${Math.random().toString(36).slice(2, 8)}`);
      state = await loadWorkspaceState(r, ws.id);
      expect(state.page).toMatchObject({ publishedAt: null });
    });
  });
}
