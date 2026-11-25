"use client";

/**
 * The FTU screen. Owns the chat (AI SDK useChat), the session lifecycle and the workspace snapshot.
 * Rendering of individual tool results lives in ToolPartView; this file only wires actions.
 */
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from "ai";
import { RotateCcwIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStickToBottomContext } from "use-stick-to-bottom";
import type { AskUserOutput } from "@/agent/tools/askUser";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { WorkspaceSnapshot } from "@/lib/snapshot";
import { Composer } from "./Composer";
import { StartScreen } from "./StartScreen";
import { ToolPartView } from "./ToolPartView";
import { showThinking } from "./thinking";
import { isToolPart, type AskPart } from "./types";
import { trackClientEvent, UpgradeDialog, type DomainPreview } from "./UpgradeDialog";
import { BrandCard, ProgressSteps, WorkspacePanel } from "./WorkspacePanel";

type Offer = { headline: string; cta: string; price: string };

/**
 * Re-engages "stick to bottom" when the user acts (send / tap an answer) and when a turn finishes.
 * Without it, once the stuck state breaks (content above changes height), new cards land below the fold.
 */
function ScrollToBottomOn({ signal }: { signal: string }) {
  const { scrollToBottom } = useStickToBottomContext();
  useEffect(() => {
    void scrollToBottom();
  }, [signal, scrollToBottom]);
  return null;
}

/**
 * Team/test runs are excluded from the funnel (like Ploy excluding its own accounts).
 * Visit with ?internal=1 once to flag this browser; ?internal=0 clears it.
 */
function isInternalBrowser(): boolean {
  try {
    const flag = new URLSearchParams(window.location.search).get("internal");
    if (flag === "1") localStorage.setItem("ploy_internal", "1");
    if (flag === "0") localStorage.removeItem("ploy_internal");
    return localStorage.getItem("ploy_internal") === "1";
  } catch {
    return false;
  }
}

async function openSession(): Promise<{ ok: true } | { ok: false; message: string }> {
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ internal: isInternalBrowser() }),
  }).catch(() => null);
  if (res?.ok) return { ok: true };
  const body = await res?.json().catch(() => null);
  return { ok: false, message: body?.message ?? "We couldn't start a session. Check your connection and try again." };
}

function findPendingAsk(messages: UIMessage[]): AskPart | null {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return null;
  const part = last.parts.find((p) => p.type === "tool-askUser" && (p as AskPart).state === "input-available");
  return (part as AskPart) ?? null;
}

export function Launchpad({
  initialMessages,
  initialSnapshot,
  hasSession,
}: {
  initialMessages: UIMessage[];
  initialSnapshot: WorkspaceSnapshot;
  hasSession: boolean;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [notice, setNotice] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(hasSession);
  const [offer, setOffer] = useState<{ offer: Offer; preview?: DomainPreview } | null>(null);
  const opening = useRef<Promise<boolean> | null>(null);

  const refreshSnapshot = useCallback(async () => {
    const res = await fetch("/api/workspace").catch(() => null);
    if (res?.ok) setSnapshot(await res.json());
  }, []);

  const { messages, sendMessage, addToolOutput, status, stop } = useChat({
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // The server keeps the history; we only send the newest message (see agent/messages.ts).
      prepareSendMessagesRequest: ({ messages: all }) => ({ body: { message: all.at(-1) } }),
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onFinish: () => void refreshSnapshot(),
    onError: () => void refreshSnapshot(),
  });

  // Opening the page starts the FTU (logs ftu.opened). Rate limits surface as a friendly notice.
  const ensureSession = useCallback(async () => {
    if (sessionReady) return true;
    opening.current ??= openSession().then((r) => {
      if (!r.ok) setNotice(r.message);
      else setSessionReady(true);
      opening.current = null;
      return r.ok;
    });
    return opening.current;
  }, [sessionReady]);

  useEffect(() => {
    if (!hasSession) void ensureSession();
  }, [hasSession, ensureSession]);

  const busy = status === "submitted" || status === "streaming";
  const pendingAsk = findPendingAsk(messages);
  const published = useMemo(
    () =>
      Boolean(snapshot.page?.publishedAt) ||
      messages.some((m) => m.parts.some((p) => p.type === "tool-publishPage" && (p as { output?: { ok?: boolean } }).output?.ok === true)),
    [messages, snapshot.page],
  );

  const send = useCallback(
    async (text: string) => {
      if (!(await ensureSession())) return;
      // Typing while a question is pending answers that question (keeps the tool call complete).
      const ask = findPendingAsk(messages);
      if (ask) addToolOutput({ tool: "askUser", toolCallId: ask.toolCallId, output: { text } });
      else void sendMessage({ text });
    },
    [ensureSession, messages, addToolOutput, sendMessage],
  );

  const actions = {
    answer: (toolCallId: string, output: AskUserOutput) => addToolOutput({ tool: "askUser", toolCallId, output }),
    publish: () => void sendMessage({ text: "Publish it" }),
    upgrade: (o: Offer, preview?: DomainPreview) => {
      void trackClientEvent("upgrade.clicked");
      setOffer({ offer: o, preview });
    },
    busy,
    published,
  };

  const startOver = async () => {
    await fetch("/api/session", { method: "DELETE" }).catch(() => {});
    window.location.reload();
  };

  if (!messages.length) {
    return <StartScreen onStart={send} disabled={busy || Boolean(notice)} notice={notice} />;
  }


  return (
    <div className="mx-auto grid h-[calc(100dvh-57px)] max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="flex min-h-0 flex-col">
        <div className="space-y-3 py-3 lg:hidden">
          <ProgressSteps snapshot={snapshot} />
          {snapshot.brand ? (
            <details className="rounded-2xl border border-neutral-200 bg-white">
              <summary className="cursor-pointer px-4 py-2 text-sm font-medium">Brand guidelines</summary>
              <div className="p-2">
                <BrandCard brand={snapshot.brand} persona={snapshot.persona} />
              </div>
            </details>
          ) : null}
        </div>

        <Conversation className="min-h-0 flex-1">
          <ConversationContent className="gap-5 px-0 py-6">
            {messages.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent className={m.role === "assistant" ? "w-full max-w-full space-y-3 bg-transparent p-0" : undefined}>
                  {m.parts.map((part, i) => {
                    if (part.type === "text") return part.text ? <MessageResponse key={i}>{part.text}</MessageResponse> : null;
                    if (isToolPart(part)) return <ToolPartView key={part.toolCallId ?? i} part={part} actions={actions} />;
                    return null;
                  })}
                </MessageContent>
              </Message>
            ))}
            {showThinking(messages, busy) ? <Shimmer className="text-sm">Thinking…</Shimmer> : null}
            {status === "error" ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
                <span>I lost my train of thought for a second.</span>
                <button
                  type="button"
                  onClick={() => void sendMessage({ text: "Please continue where you left off." })}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  <RotateCcwIcon className="size-3" /> Retry
                </button>
              </div>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
          <ScrollToBottomOn signal={status === "streaming" ? "streaming" : `${status}:${messages.length}`} />
        </Conversation>

        <div className="pb-4 pt-2">
          <Composer
            onSend={send}
            onStop={stop}
            busy={busy}
            placeholder={pendingAsk ? "Tap an answer above, or type your own…" : "Ask a question or tell me what to change…"}
          />
          <div className="mt-2 flex justify-end">
            <button type="button" onClick={startOver} className="text-xs text-neutral-400 hover:text-neutral-700 hover:underline">
              Start over
            </button>
          </div>
        </div>
      </section>

      <div className="hidden overflow-y-auto py-6 lg:block">
        <WorkspacePanel snapshot={snapshot} />
      </div>

      {offer ? <UpgradeDialog offer={offer.offer} preview={offer.preview} onClose={() => setOffer(null)} /> : null}
    </div>
  );
}
