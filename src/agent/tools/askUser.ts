import { tool } from "ai";
import { z } from "zod";

/**
 * Client-side tool: no `execute`. The model's call stops the loop, the browser renders tappable chips,
 * and the tap is sent back with addToolOutput. "Ask" stays structured and one tap away.
 */
export const AskUserInput = z.object({
  question: z.string().min(1).max(200),
  options: z.array(z.object({ id: z.string().min(1).max(60), label: z.string().min(1).max(60) })).max(4),
  allowFreeText: z.boolean().describe("Also let the user type an answer (use for names, corrections, 'something else')"),
});
export const AskUserOutput = z.object({ id: z.string().max(60).optional(), label: z.string().max(60).optional(), text: z.string().max(500).optional() });
export type AskUserInput = z.infer<typeof AskUserInput>;
export type AskUserOutput = z.infer<typeof AskUserOutput>;

export const askUserTool = tool({
  description:
    "Ask the user ONE short question with up to 4 tappable answers you pre-guessed. Use it instead of asking in plain text. You will receive their tap or typed answer.",
  inputSchema: AskUserInput,
  outputSchema: AskUserOutput,
});
