"use client";

import type { AskUserOutput } from "@/agent/tools/askUser";
import type { AskPart } from "../types";

/** The "ask" in scrape → infer → ask: one question, pre-guessed answers, one tap. */
export function AskUserChips({ part, onAnswer, disabled }: { part: AskPart; onAnswer: (o: AskUserOutput) => void; disabled: boolean }) {
  const answered = part.state === "output-available" ? (part.output as AskUserOutput) : null;
  const { question, options, allowFreeText } = part.input ?? { question: "", options: [], allowFreeText: false };

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-medium">{question}</p>
      {answered ? (
        <p className="mt-2 inline-block rounded-full bg-neutral-900 px-3 py-1 text-sm text-white">{answered.label ?? answered.text}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={disabled}
                onClick={() => onAnswer({ id: o.id, label: o.label })}
                className="rounded-full border border-neutral-300 px-4 py-2 text-sm transition hover:border-neutral-900 hover:bg-neutral-900 hover:text-white disabled:opacity-50"
              >
                {o.label}
              </button>
            ))}
          </div>
          {allowFreeText ? <p className="mt-2 text-xs text-neutral-500">…or type your own answer below.</p> : null}
        </>
      )}
    </div>
  );
}
