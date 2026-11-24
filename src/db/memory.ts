/**
 * In-memory Repos. Used by unit tests and by local development before Supabase keys exist.
 * Not for production: state lives in one server process.
 */
import { randomUUID } from "node:crypto";
import type { UIMessage } from "ai";
import type { Brand } from "@/lib/schemas";
import { SEED_ROUTES } from "./seedRoutes";
import type { Asset, Page, Repos, StoredEvent, Workspace } from "./types";

const now = () => new Date().toISOString();
const clone = <T>(v: T): T => structuredClone(v);

export function createMemoryRepos(): Repos {
  const workspaces = new Map<string, Workspace>();
  const sessions = new Map<string, string>(); // sessionHash → workspace id
  const brands = new Map<string, Brand>();
  const assets: Asset[] = [];
  const pages = new Map<string, Page>();
  const messages = new Map<string, UIMessage[]>();
  const events: StoredEvent[] = [];
  const cache = new Map<string, { result: unknown; at: number }>();

  const mustGetWs = (id: string) => {
    const ws = workspaces.get(id);
    if (!ws) throw new Error(`workspace ${id} not found`);
    return ws;
  };

  const uniqueSlug = (base: string) => {
    const taken = new Set([...pages.values()].map((p) => p.slug));
    if (!taken.has(base)) return base;
    for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  };

  return {
    workspaces: {
      async create({ ipHash, input, sessionHash }) {
        const ws: Workspace = {
          id: randomUUID(), ipHash, input: input ?? null, businessName: null, persona: null,
          goalId: null, routeVariant: null, planShown: false, createdAt: now(),
        };
        workspaces.set(ws.id, ws);
        if (sessionHash) sessions.set(sessionHash, ws.id);
        return clone(ws);
      },
      async getBySessionHash(hash) {
        const id = sessions.get(hash);
        return id ? clone(workspaces.get(id) ?? null) : null;
      },
      async get(id) {
        const ws = workspaces.get(id);
        return ws ? clone(ws) : null;
      },
      async update(id, patch) {
        const next = { ...mustGetWs(id), ...patch };
        workspaces.set(id, next);
        return clone(next);
      },
      async countRecentByIp(ipHash, sinceMs) {
        const since = Date.now() - sinceMs;
        return [...workspaces.values()].filter((w) => w.ipHash === ipHash && Date.parse(w.createdAt) >= since).length;
      },
    },
    brands: {
      async get(id) {
        const b = brands.get(id);
        return b ? clone(b) : null;
      },
      async upsert(id, brand) {
        brands.set(id, clone(brand));
        return clone(brand);
      },
    },
    assets: {
      async add(a) {
        const asset: Asset = { ...a, id: randomUUID(), createdAt: now() };
        assets.push(asset);
        return clone(asset);
      },
      async listByWorkspace(id) {
        return clone(assets.filter((a) => a.workspaceId === id));
      },
    },
    pages: {
      async upsertDraft(workspaceId, kind, content, baseSlug) {
        const existing = [...pages.values()].find((p) => p.workspaceId === workspaceId);
        const page: Page = existing
          ? { ...existing, kind, content }
          : { id: randomUUID(), workspaceId, slug: uniqueSlug(baseSlug), kind, content, publishedAt: null, createdAt: now() };
        pages.set(page.id, clone(page));
        return clone(page);
      },
      async getByWorkspace(id) {
        const p = [...pages.values()].find((x) => x.workspaceId === id);
        return p ? clone(p) : null;
      },
      async getBySlug(slug) {
        const p = [...pages.values()].find((x) => x.slug === slug);
        return p ? clone(p) : null;
      },
      async publish(id) {
        const p = pages.get(id);
        if (!p) throw new Error(`page ${id} not found`);
        const next = p.publishedAt ? p : { ...p, publishedAt: now() };
        pages.set(id, next);
        return clone(next);
      },
    },
    messages: {
      async load(id) {
        return clone(messages.get(id) ?? []);
      },
      async save(id, msgs) {
        messages.set(id, clone(msgs));
      },
    },
    routes: {
      async listActive() {
        return clone(SEED_ROUTES);
      },
    },
    events: {
      async track({ workspaceId, name, props }) {
        events.push({ id: events.length + 1, workspaceId, name, props: props ?? {}, createdAt: now() });
      },
      async list(sinceMs) {
        const since = sinceMs ? Date.now() - sinceMs : 0;
        return clone(events.filter((e) => Date.parse(e.createdAt) >= since));
      },
    },
    scrapeCache: {
      async get(domain, maxAgeMs) {
        const hit = cache.get(domain);
        return hit && Date.now() - hit.at < maxAgeMs ? clone(hit.result) : null;
      },
      async put(domain, result) {
        cache.set(domain, { result: clone(result), at: Date.now() });
      },
    },
  };
}
