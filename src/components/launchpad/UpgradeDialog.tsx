"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";

type Offer = { headline: string; cta: string; price: string };

async function track(name: "upgrade.clicked" | "subscribed") {
  await fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }).catch(() => {});
}

/** Demo checkout: logs the funnel events; no payment is taken. */
export function UpgradeDialog({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{done ? "You're on Starter 🎉" : offer.headline}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-neutral-100">
            <XIcon className="size-5" />
          </button>
        </div>
        {done ? (
          <p className="mt-3 text-sm text-neutral-600">In the real product this is where your ads launch / your domain connects. Thanks for trying the demo.</p>
        ) : (
          <>
            <ul className="mt-4 space-y-2 text-sm text-neutral-700">
              <li>✓ Custom domain and unlimited publishing</li>
              <li>✓ Ads launched and optimised by Ploy</li>
              <li>✓ Analytics on every page and ad</li>
            </ul>
            <button
              type="button"
              onClick={async () => {
                await track("subscribed");
                setDone(true);
              }}
              className="mt-6 w-full rounded-full bg-neutral-900 py-3 text-sm font-semibold text-white hover:bg-neutral-700"
            >
              Start Starter · {offer.price}
            </button>
            <p className="mt-2 text-center text-xs text-neutral-500">Demo checkout: no payment is taken.</p>
          </>
        )}
      </div>
    </div>
  );
}

export { track as trackClientEvent };
