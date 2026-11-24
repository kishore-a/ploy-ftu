import { createMemoryRepos } from "./memory";
import { runRepoContract } from "./repos.contract";

runRepoContract("memory", () => createMemoryRepos());
