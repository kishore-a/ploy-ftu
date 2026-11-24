import { findRoute } from "@/domain/routing";
import type { WorkspaceState } from "@/domain/phases";
import type { Route } from "@/lib/schemas";
import type { Repos } from "./types";

/** Everything the phase machine needs, composed from the repositories. */
export async function loadWorkspaceState(repos: Repos, workspaceId: string, routes?: Route[]): Promise<WorkspaceState> {
  const [ws, page, allRoutes] = await Promise.all([
    repos.workspaces.get(workspaceId),
    repos.pages.getByWorkspace(workspaceId),
    routes ? Promise.resolve(routes) : repos.routes.listActive(),
  ]);
  if (!ws) throw new Error(`workspace ${workspaceId} not found`);
  const route = ws.persona && ws.goalId && ws.routeVariant ? findRoute(allRoutes, ws.persona, ws.goalId, ws.routeVariant) : null;
  return {
    persona: ws.persona,
    businessName: ws.businessName,
    goalId: ws.goalId,
    route,
    page: page ? { id: page.id, publishedAt: page.publishedAt } : null,
    planShown: ws.planShown,
  };
}
