"use client";

import { ArrowRightIcon } from "lucide-react";
import { useState } from "react";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";

export const DEMO_EXAMPLES = [
  "ugmonk.com",
  "plausible.io",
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

      <p className="mt-12 text-xs font-medium uppercase tracking-wide text-neutral-400">What you&apos;ll get · real results from these examples</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {RESULTS.map((r) => (
          <li key={r.title} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static example thumbnails */}
            <img src={r.image} alt={r.alt} className="aspect-[16/10] w-full border-b border-neutral-100 object-cover object-top" loading="lazy" />
            <div className="p-3">
              <p className="text-xs text-neutral-500">{r.who}</p>
              <p className="text-sm font-medium">{r.title}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-center text-xs text-neutral-500">{STEPS.join("  →  ")}</p>
    </div>
  );
}

/** Real output from the three demo examples (show the payoff before asking anyone to type). */
const RESULTS = [
  { image: "/examples/shop.png", who: "Online shop", title: "Launch ads from your product photo + a landing page", alt: "Ugmonk launch page with an ad made from their tote photo" },
  { image: "/examples/saas.png", who: "Software company", title: "A sourced comparison with your top competitor", alt: "Plausible vs Matomo comparison table built from public info" },
  { image: "/examples/local.png", who: "No website yet", title: "A website for your business in about a minute", alt: "Bright Smiles dental clinic website" },
];
