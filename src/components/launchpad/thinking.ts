import type { UIMessage } from "ai";

/**
 * Whether to show the "Thinking…" indicator: the agent is busy and nothing on screen shows progress —
 * right after sending, while the model reasons (empty reasoning parts), or between steps after a tool finished.
 * Hidden while text streams or while a tool shows its own "Reading…/Designing…" row.
 */
export function showThinking(messages: UIMessage[], busy: boolean): boolean {
  if (!busy) return false;
  const last = messages.at(-1);
  if (!last || last.role === "user") return true;
  const visible = last.parts.filter((p) => p.type !== "step-start" && !(p.type === "reasoning" && !(p as { text?: string }).text));
  const tail = visible.at(-1) as { type: string; state?: string } | undefined;
  if (!tail) return true;
  if (tail.type === "text" || tail.type === "reasoning") return false;
  if (tail.type.startsWith("tool-")) return tail.state === "output-available" || tail.state === "output-error";
  return true;
}
