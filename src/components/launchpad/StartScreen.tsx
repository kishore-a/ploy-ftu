"use client";

import { ArrowRightIcon } from "lucide-react";
import { useState } from "react";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";

export const DEMO_EXAMPLES = [
  "mayascandles.com",
  "paysimple.io",
  "No website yet: I run Bright Smiles, a dentist in Austin",
];

const STEPS = ["Read your business", "Make something real", "Go live"];

/** Empty state: never a blank chat. One input, real examples, and what will happen. */
export function StartScreen({ onStart, disabled, notice }: { onStart: (text: string) => void; disabled: boolean; notice: string | null }) {
  const [value, setValue] = useState("");
  const submit = (text: string) => {
    const t = text.trim();
    if (t && !disabled) onStart(t);
  };

  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-2xl flex-col justify-center px-4 py-12">
      <p className="text-sm font-medium text-neutral-500">Welcome to Ploy</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">Let&apos;s get your first win in about 3 minutes.</h1>
      <p className="mt-4 text-lg text-neutral-600">
        Paste your website and I&apos;ll learn your brand, then build something you can publish today. No website? Just describe your business.
      </p>

      <form
        className="mt-8 flex gap-2 rounded-full border border-neutral-300 bg-white p-1.5 shadow-sm focus-within:border-neutral-900"
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="yourwebsite.com  or  “I run a dental clinic in Austin”"
          aria-label="Your website or a one-line description of your business"
          className="min-w-0 flex-1 bg-transparent px-4 text-base outline-none"
          maxLength={500}
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          Start <ArrowRightIcon className="size-4" />
        </button>
      </form>

      {notice ? <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{notice}</p> : null}

      <p className="mt-6 text-xs font-medium uppercase tracking-wide text-neutral-400">Or try an example</p>
      <Suggestions className="mt-2">
        {DEMO_EXAMPLES.map((s) => (
          <Suggestion key={s} suggestion={s} onClick={(text) => submit(text)} disabled={disabled} />
        ))}
      </Suggestions>

      <ol className="mt-12 grid grid-cols-3 gap-3 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className="rounded-2xl bg-neutral-100 p-4">
            <span className="block text-xs font-semibold text-neutral-400">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}
