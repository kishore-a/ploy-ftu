/**
 * Never trust chat history from the browser. The client sends only its newest message;
 * we merge it into the history stored in the DB:
 *  - a new user message is appended (a re-sent id is ignored);
 *  - an assistant message is accepted only if it is the stored last message, and only its
 *    pending askUser answers are taken (validated) — everything else stays as stored;
 *  - if the user types while an askUser question is pending, the text becomes that answer
 *    (an unanswered tool call would otherwise break the conversation).
 * `changed: false` means nothing new arrived, so the route can skip running the model.
 */
import type { UIMessage } from "ai";
import { AskUserOutput } from "./tools/askUser";

type ToolPart = { type: string; toolCallId: string; state: string; output?: unknown; input?: unknown; preliminary?: boolean };
const isTool = (p: unknown): p is ToolPart => typeof (p as ToolPart)?.type === "string" && (p as ToolPart).type.startsWith("tool-");
const isPendingAsk = (p: unknown): p is ToolPart => isTool(p) && p.type === "tool-askUser" && p.state === "input-available";

const USER_TEXT_MAX = 2000;

export type MergeResult = { messages: UIMessage[]; isFirstUserMessage: boolean; changed: boolean };

export function mergeIncoming(stored: UIMessage[], incoming: UIMessage): MergeResult {
  const unchanged: MergeResult = { messages: stored, isFirstUserMessage: false, changed: false };
  const isFirstUserMessage = incoming.role === "user" && !stored.some((m) => m.role === "user");
  const last = stored.at(-1);

  if (incoming.role === "user") {
    if (stored.some((m) => m.id === incoming.id)) return unchanged;
    const text = textOf(incoming);
    if (!text) return unchanged;
    const pending = last?.role === "assistant" ? last.parts.findIndex(isPendingAsk) : -1;
    if (last && pending >= 0) {
      const parts = [...last.parts];
      parts[pending] = { ...(parts[pending] as ToolPart), state: "output-available", output: { text: text.slice(0, 500) } } as never;
      return { messages: [...stored.slice(0, -1), { ...last, parts }], isFirstUserMessage, changed: true };
    }
    const user: UIMessage = { id: String(incoming.id).slice(0, 64), role: "user", parts: [{ type: "text", text }] };
    return { messages: [...stored, user], isFirstUserMessage, changed: true };
  }

  if (incoming.role === "assistant" && last && last.id === incoming.id) {
    let changed = false;
    const parts = last.parts.map((part) => {
      if (!isPendingAsk(part)) return part;
      const answer = (incoming.parts as unknown[]).find((p): p is ToolPart => isTool(p) && p.type === "tool-askUser" && p.toolCallId === part.toolCallId);
      const parsed = answer?.state === "output-available" ? AskUserOutput.safeParse(answer.output) : null;
      if (!parsed?.success) return part;
      changed = true;
      return { ...part, state: "output-available", output: parsed.data } as never;
    });
    return changed ? { messages: [...stored.slice(0, -1), { ...last, parts }], isFirstUserMessage: false, changed } : unchanged;
  }

  return unchanged;
}

/**
 * Repairs history saved from a cancelled stream (Stop button, closed tab): server tool calls that never
 * finished, and progress-only (preliminary) outputs, are removed so the next turn doesn't fail with a
 * missing tool result. A pending askUser survives only in the last message (where it can still be answered).
 */
export function sanitizeHistory(messages: UIMessage[]): UIMessage[] {
  return messages.map((m, i) => {
    if (m.role !== "assistant") return m;
    const isLast = i === messages.length - 1;
    const parts = m.parts.filter((part) => {
      if (!isTool(part)) return true;
      const p = part as ToolPart;
      if (p.preliminary) return false;
      if (p.state === "output-available" || p.state === "output-error") return true;
      return isLast && isPendingAsk(p);
    });
    return parts.length === m.parts.length ? m : { ...m, parts };
  });
}

function textOf(m: UIMessage): string {
  return m.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join(" ")
    .trim()
    .slice(0, USER_TEXT_MAX);
}
