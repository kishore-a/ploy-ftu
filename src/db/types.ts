/**
 * Repository interfaces. Business logic (tools, routes) depends only on these,
 * never on Supabase directly. Implementations: ./memory.ts (tests, local dev) and ./supabase/repos.ts.
 */
import type { UIMessage } from "ai";
import type { Brand, PageContent, PageKind, Persona, Route } from "@/lib/schemas";

export type Workspace = {
  id: string;
  ipHash: string;
  input: string | null;
  businessName: string | null;
  persona: Persona | null;
  goalId: string | null;
  routeVariant: string | null;
  planShown: boolean;
  createdAt: string;
};

export type WorkspacePatch = Partial<Pick<Workspace, "input" | "businessName" | "persona" | "goalId" | "routeVariant" | "planShown">>;

export type Asset = {
  id: string;
  workspaceId: string;
  kind: "ad_image";
  storagePath: string;
  publicUrl: string;
  prompt: string;
  createdAt: string;
};
export type NewAsset = Omit<Asset, "id" | "createdAt">;

export type Page = {
  id: string;
  workspaceId: string;
  slug: string;
  kind: PageKind;
  content: PageContent;
  publishedAt: string | null;
  createdAt: string;
};

export type StoredEvent = {
  id: number;
  workspaceId: string | null;
  name: string;
  props: Record<string, unknown>;
  createdAt: string;
};

export interface Repos {
  workspaces: {
    /** sessionHash = sha256 of the cookie secret; the raw secret is never stored. */
    create(i: { ipHash: string; input?: string; sessionHash?: string }): Promise<Workspace>;
    getBySessionHash(sessionHash: string): Promise<Workspace | null>;
    get(id: string): Promise<Workspace | null>;
    update(id: string, patch: WorkspacePatch): Promise<Workspace>;
    countRecentByIp(ipHash: string, sinceMs: number): Promise<number>;
  };
  brands: {
    get(workspaceId: string): Promise<Brand | null>;
    upsert(workspaceId: string, brand: Brand): Promise<Brand>;
  };
  assets: {
    add(a: NewAsset): Promise<Asset>;
    listByWorkspace(workspaceId: string): Promise<Asset[]>;
  };
  pages: {
    /** One page per workspace: creates it (with a unique slug) or replaces its content. */
    upsertDraft(workspaceId: string, kind: PageKind, content: PageContent, baseSlug: string): Promise<Page>;
    getByWorkspace(workspaceId: string): Promise<Page | null>;
    getBySlug(slug: string): Promise<Page | null>;
    /** Idempotent: publishing twice keeps the first publishedAt. */
    publish(id: string): Promise<Page>;
  };
  messages: {
    load(workspaceId: string): Promise<UIMessage[]>;
    save(workspaceId: string, messages: UIMessage[]): Promise<void>;
  };
  routes: {
    listActive(): Promise<Route[]>;
  };
  events: {
    track(e: { workspaceId: string | null; name: string; props?: Record<string, unknown> }): Promise<void>;
    list(sinceMs?: number): Promise<StoredEvent[]>;
  };
  scrapeCache: {
    get(domain: string, maxAgeMs: number): Promise<unknown | null>;
    put(domain: string, result: unknown): Promise<void>;
  };
}
