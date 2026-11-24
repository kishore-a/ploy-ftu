/**
 * Never trust chat history from the browser. The client sends only its newest message;
 * we merge it into the history stored in the DB:
 *  - a new user message is appended (a re-sent id is ignored);
 *  - an assistant message is accepted only if it is the stored last message, and only its
 *    pending askUser answers are taken (validated) — everything else stays as stored;
 *  - if the user types while an askUser question is pending, the text becomes that answer
 *    (an unanswered tool call would otherwise break the conversation).
 */
import type { UIMessage } from "ai";
import { AskUserOutput } from "./tools/askUser";

type ToolPart = { type: string; toolCallId: string; state: string; output?: unknown; input?: unknown };
const isPendingAsk = (p: unknown): p is ToolPart =>
  !!p && (p as ToolPart).type === "tool-askUser" && (p as ToolPart).state === "input-available";

export function mergeIncoming(stored: UIMessage[], incoming: UIMessage): { messages: UIMessage[]; isFirstUserMessage: boolean } {
  const isFirstUserMessage = incoming.role === "user" && !stored.some((m) => m.role === "user");
  const last = stored.at(-1);

  if (incoming.role === "user") {
    if (stored.some((m) => m.id === incoming.id)) return { messages: stored, isFirstUserMessage: false };
    const pending = last?.role === "assistant" ? last.parts.findIndex(isPendingAsk) : -1;
    if (last && pending >= 0) {
      const text = incoming.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim().slice(0, 500);
      const parts = [...last.parts];
      parts[pending] = { ...(parts[pending] as ToolPart), state: "output-available", output: { text } } as never;
      return { messages: [...stored.slice(0, -1), { ...last, parts }], isFirstUserMessage };
    }
    return { messages: [...stored, sanitizeUser(incoming)], isFirstUserMessage };
  }

  if (incoming.role === "assistant" && last && last.id === incoming.id) {
    const parts = last.parts.map((part) => {
      if (!isPendingAsk(part)) return part;
      const answer = (incoming.parts as unknown[]).find(
        (p): p is ToolPart => (p as ToolPart).type === "tool-askUser" && (p as ToolPart).toolCallId === part.toolCallId,
      );
      const parsed = answer?.state === "output-available" ? AskUserOutput.safeParse(answer.output) : null;
      return parsed?.success ? ({ ...part, state: "output-available", output: parsed.data } as never) : part;
    });
    return { messages: [...stored.slice(0, -1), { ...last, parts }], isFirstUserMessage: false };
  }

  return { messages: stored, isFirstUserMessage: false };
}

/** Keep only text parts from user messages, trimmed. */
function sanitizeUser(m: UIMessage): UIMessage {
  const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim().slice(0, 2000);
  return { id: String(m.id).slice(0, 64), role: "user", parts: [{ type: "text", text }] };
}
