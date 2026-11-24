import type { Repos } from "@/db/types";
import type { Route } from "@/lib/schemas";
import type { Services } from "@/services/types";

/** Everything a tool needs. Built once per chat request; state is re-read from repos when needed. */
export type AgentContext = {
  workspaceId: string;
  repos: Repos;
  services: Services;
  routes: Route[];
};
