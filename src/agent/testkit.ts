/** Test helpers: an AgentContext wired to memory repos and mock vendors. */
import { createMemoryRepos } from "@/db/memory";
import { createMockServices } from "@/services/mock";
import type { Services } from "@/services/types";
import type { AgentContext } from "./context";

export async function makeTestContext(overrides: Partial<Services> = {}): Promise<AgentContext> {
  const repos = createMemoryRepos();
  const ws = await repos.workspaces.create({ ipHash: "test" });
  return {
    workspaceId: ws.id,
    repos,
    services: { ...createMockServices(), ...overrides },
    routes: await repos.routes.listActive(),
  };
}
