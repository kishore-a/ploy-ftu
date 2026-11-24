/**
 * Supabase implementation of Repos. The only place in the app that knows table and column names.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";
import { Brand, PageContent, Route } from "@/lib/schemas";
import type { Asset, Page, Repos, StoredEvent, Workspace } from "../types";

type Row = Record<string, unknown>;

const UNIQUE_VIOLATION = "23505";

function check<T>(res: { data: T; error: { message: string; code?: string } | null }, what: string): T {
  if (res.error) throw Object.assign(new Error(`${what}: ${res.error.message}`), { code: res.error.code });
  return res.data;
}

const toWorkspace = (r: Row): Workspace => ({
  id: r.id as string,
  ipHash: r.ip_hash as string,
  input: (r.input as string) ?? null,
  businessName: (r.business_name as string) ?? null,
  persona: (r.persona as Workspace["persona"]) ?? null,
  goalId: (r.goal_id as string) ?? null,
  routeVariant: (r.route_variant as string) ?? null,
  planShown: Boolean(r.plan_shown),
  createdAt: r.created_at as string,
});

const toPage = (r: Row): Page => ({
  id: r.id as string,
  workspaceId: r.workspace_id as string,
  slug: r.slug as string,
  kind: r.kind as Page["kind"],
  content: PageContent.parse(r.content),
  publishedAt: (r.published_at as string) ?? null,
  createdAt: r.created_at as string,
});

const toAsset = (r: Row): Asset => ({
  id: r.id as string,
  workspaceId: r.workspace_id as string,
  kind: r.kind as Asset["kind"],
  storagePath: r.storage_path as string,
  publicUrl: r.public_url as string,
  prompt: r.prompt as string,
  createdAt: r.created_at as string,
});

export function createSupabaseRepos(db: SupabaseClient): Repos {
  const repos: Repos = {
    workspaces: {
      async create({ ipHash, input, sessionHash }) {
        const row = check(
          await db.from("workspaces").insert({ ip_hash: ipHash, input: input ?? null, session_hash: sessionHash ?? null }).select().single(),
          "create workspace",
        );
        return toWorkspace(row);
      },
      async getBySessionHash(hash) {
        const row = check(await db.from("workspaces").select().eq("session_hash", hash).maybeSingle(), "get workspace by session");
        return row ? toWorkspace(row) : null;
      },
      async get(id) {
        const row = check(await db.from("workspaces").select().eq("id", id).maybeSingle(), "get workspace");
        return row ? toWorkspace(row) : null;
      },
      async update(id, p) {
        const patch: Row = {};
        if (p.input !== undefined) patch.input = p.input;
        if (p.businessName !== undefined) patch.business_name = p.businessName;
        if (p.persona !== undefined) patch.persona = p.persona;
        if (p.goalId !== undefined) patch.goal_id = p.goalId;
        if (p.routeVariant !== undefined) patch.route_variant = p.routeVariant;
        if (p.planShown !== undefined) patch.plan_shown = p.planShown;
        const row = check(await db.from("workspaces").update(patch).eq("id", id).select().single(), "update workspace");
        return toWorkspace(row);
      },
      async countRecentByIp(ipHash, sinceMs) {
        const since = new Date(Date.now() - sinceMs).toISOString();
        const res = await db.from("workspaces").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
        check(res, "count workspaces");
        return res.count ?? 0;
      },
    },
    brands: {
      async get(id) {
        const row = check(await db.from("brands").select("data").eq("workspace_id", id).maybeSingle(), "get brand");
        return row ? Brand.parse(row.data) : null;
      },
      async upsert(id, brand) {
        check(await db.from("brands").upsert({ workspace_id: id, data: brand, updated_at: new Date().toISOString() }), "upsert brand");
        return brand;
      },
    },
    assets: {
      async add(a) {
        const row = check(
          await db.from("assets").insert({
            workspace_id: a.workspaceId, kind: a.kind, storage_path: a.storagePath, public_url: a.publicUrl, prompt: a.prompt,
          }).select().single(),
          "add asset",
        );
        return toAsset(row);
      },
      async listByWorkspace(id) {
        const rows = check(await db.from("assets").select().eq("workspace_id", id).order("created_at"), "list assets");
        return (rows ?? []).map(toAsset);
      },
    },
    pages: {
      async upsertDraft(workspaceId, kind, content, baseSlug) {
        const existing = await repos.pages.getByWorkspace(workspaceId);
        if (existing) {
          const row = check(await db.from("pages").update({ kind, content }).eq("id", existing.id).select().single(), "update page");
          return toPage(row);
        }
        // Insert with the base slug, then -2, -3 … on unique-slug collisions.
        for (let n = 1; n <= 50; n++) {
          const slug = n === 1 ? baseSlug : `${baseSlug}-${n}`;
          const res = await db.from("pages").insert({ workspace_id: workspaceId, slug, kind, content }).select().single();
          if (!res.error) return toPage(res.data);
          if (res.error.code !== UNIQUE_VIOLATION) check(res, "insert page");
          // A concurrent request may have created this workspace's page: return it instead of a second one.
          const raced = await repos.pages.getByWorkspace(workspaceId);
          if (raced) return raced;
        }
        throw new Error(`could not find a free slug for ${baseSlug}`);
      },
      async getByWorkspace(id) {
        const row = check(await db.from("pages").select().eq("workspace_id", id).maybeSingle(), "get page");
        return row ? toPage(row) : null;
      },
      async getBySlug(slug) {
        const row = check(await db.from("pages").select().eq("slug", slug).maybeSingle(), "get page by slug");
        return row ? toPage(row) : null;
      },
      async publish(id) {
        // Only sets published_at when it is still null, so repeated publishes keep the first timestamp.
        await db.from("pages").update({ published_at: new Date().toISOString() }).eq("id", id).is("published_at", null);
        const row = check(await db.from("pages").select().eq("id", id).single(), "publish page");
        return toPage(row);
      },
    },
    messages: {
      async load(id) {
        const row = check(await db.from("messages").select("ui_messages").eq("workspace_id", id).maybeSingle(), "load messages");
        return (row?.ui_messages as UIMessage[]) ?? [];
      },
      async save(id, msgs) {
        check(
          await db.from("messages").upsert({ workspace_id: id, ui_messages: msgs, updated_at: new Date().toISOString() }),
          "save messages",
        );
      },
    },
    routes: {
      async listActive() {
        const rows = check(await db.from("routes").select().eq("active", true).order("sort_order"), "list routes");
        return (rows ?? []).map((r: Row) =>
          Route.parse({
            persona: r.persona, goalId: r.goal_id, goalLabel: r.goal_label, variant: r.variant,
            firstWin: r.first_win, nextSteps: r.next_steps, upgradeOffer: r.upgrade_offer,
          }),
        );
      },
    },
    events: {
      async track({ workspaceId, name, props }) {
        // Analytics must never break the user flow: log and continue.
        const { error } = await db.from("events").insert({ workspace_id: workspaceId, name, props: props ?? {} });
        if (error) console.error(`[events] failed to track ${name}: ${error.message}`);
      },
      async list(sinceMs) {
        let q = db.from("events").select().order("created_at", { ascending: true }).limit(10000);
        if (sinceMs) q = q.gte("created_at", new Date(Date.now() - sinceMs).toISOString());
        const rows = check(await q, "list events");
        return (rows ?? []).map(
          (r: Row): StoredEvent => ({
            id: Number(r.id), workspaceId: (r.workspace_id as string) ?? null, name: r.name as string,
            props: (r.props as Record<string, unknown>) ?? {}, createdAt: r.created_at as string,
          }),
        );
      },
    },
    scrapeCache: {
      async get(domain, maxAgeMs) {
        const since = new Date(Date.now() - maxAgeMs).toISOString();
        const row = check(await db.from("scrape_cache").select("result").eq("domain", domain).gte("fetched_at", since).maybeSingle(), "get cache");
        return row?.result ?? null;
      },
      async put(domain, result) {
        check(await db.from("scrape_cache").upsert({ domain, result, fetched_at: new Date().toISOString() }), "put cache");
      },
    },
  };
  return repos;
}
