import { connection } from "next/server";
import { Suspense } from "react";
import { getRepos } from "@/db";
import { Launchpad } from "@/components/launchpad/Launchpad";
import { EMPTY_SNAPSHOT, loadSnapshot } from "@/lib/snapshot";
import { currentWorkspace } from "@/lib/workspaceCookie";

/** Static shell renders instantly; the visitor's workspace (cookie + DB) streams in behind Suspense. */
export default function Home() {
  return (
    <Suspense fallback={<LaunchpadFallback />}>
      <ResumedLaunchpad />
    </Suspense>
  );
}

/** Resume the visitor's workspace (messages + snapshot) so a refresh never loses progress. */
async function ResumedLaunchpad() {
  await connection(); // per-visitor: render at request time, inside the Suspense boundary
  const repos = getRepos();
  const workspace = await currentWorkspace(repos);

  const [messages, snapshot] = workspace
    ? await Promise.all([repos.messages.load(workspace.id), loadSnapshot(repos, workspace.id)])
    : [[], EMPTY_SNAPSHOT];

  return <Launchpad initialMessages={messages} initialSnapshot={snapshot} hasSession={Boolean(workspace)} />;
}

function LaunchpadFallback() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse px-4 py-24">
      <div className="h-4 w-32 rounded bg-neutral-200" />
      <div className="mt-4 h-12 w-full rounded bg-neutral-200" />
      <div className="mt-8 h-14 w-full rounded-full bg-neutral-200" />
    </div>
  );
}
