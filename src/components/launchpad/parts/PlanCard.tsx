"use client";

import { CheckCircle2Icon, CircleIcon, SparklesIcon } from "lucide-react";
import type { ToolOutputs } from "../types";

type Plan = Extract<ToolOutputs["showPlan"], { ok: true }>;

/** End of onboarding: what's done, what's next (each mapped to a Ploy product), and the value-anchored upgrade. */
export function PlanCard({ plan, onUpgrade }: { plan: Plan; onUpgrade: () => void }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold">Your growth plan</p>
      <ul className="mt-3 space-y-2">
        {plan.done.map((d) => (
          <li key={d.label} className="flex items-center gap-2 text-sm">
            <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />
            <span>{d.label}</span>
            <span className="ml-auto rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">{d.primitive}</span>
          </li>
        ))}
        {plan.next.map((n) => (
          <li key={n.label} className="flex items-center gap-2 text-sm text-neutral-600">
            <CircleIcon className="size-4 shrink-0 text-neutral-300" />
            <span>{n.label}</span>
            <span className="ml-auto rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">{n.primitive}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 rounded-xl bg-neutral-900 p-4 text-white">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <SparklesIcon className="size-4" /> {plan.offer.headline}
        </p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm text-neutral-300">Starter · {plan.offer.price}</span>
          <button type="button" onClick={onUpgrade} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-neutral-900 hover:bg-neutral-200">
            {plan.offer.cta}
          </button>
        </div>
      </div>
    </div>
  );
}
