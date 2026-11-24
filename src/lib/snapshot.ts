/** What the workspace panel shows. Built on the server from saved data (never from chat text). */
import { derivePhase, type Phase } from "@/domain/phases";
import { loadWorkspaceState } from "@/db/state";
import type { Repos } from "@/db/types";
import type { Brand, PageKind, Persona } from "./schemas";

export type WorkspaceSnapshot = {
  phase: Phase;
  persona: Persona | null;
  goalLabel: string | null;
  brand: Brand | null;
  page: { slug: string; kind: PageKind; publishedAt: string | null } | null;
};

export async function loadSnapshot(repos: Repos, workspaceId: string): Promise<WorkspaceSnapshot> {
  const [state, brand, page] = await Promise.all([
    loadWorkspaceState(repos, workspaceId),
    repos.brands.get(workspaceId),
    repos.pages.getByWorkspace(workspaceId),
  ]);
  return {
    phase: derivePhase(state),
    persona: state.persona,
    goalLabel: state.route?.goalLabel ?? null,
    brand,
    page: page ? { slug: page.slug, kind: page.kind, publishedAt: page.publishedAt } : null,
  };
}

export const EMPTY_SNAPSHOT: WorkspaceSnapshot = { phase: "research", persona: null, goalLabel: null, brand: null, page: null };
