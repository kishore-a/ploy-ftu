"use client";

import { LockIcon, XIcon } from "lucide-react";
import { useState } from "react";

type Offer = { headline: string; cta: string; price: string };
/** Their live page, shown under their own domain: show, don't tell. */
export type DomainPreview = { domain: string | null; slug: string | null; liveUrl: string | null };

function DomainFrame({ preview }: { preview: DomainPreview }) {
  if (!preview.liveUrl) return null;
  const suggested = !preview.domain;
  const domain = preview.domain ?? `${(preview.slug ?? "yourbrand").replace(/-\d+$/, "").replace(/-/g, "")}.com`;
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 shadow-sm">
      <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-100 px-3 py-2">
        <span className="flex gap-1">
          <span className="size-2.5 rounded-full bg-neutral-300" />
          <span className="size-2.5 rounded-full bg-neutral-300" />
          <span className="size-2.5 rounded-full bg-neutral-300" />
        </span>
        <span className="flex flex-1 items-center gap-1.5 rounded-md bg-white px-2 py-1 text-xs text-neutral-700">
          <LockIcon className="size-3 text-emerald-600" /> {domain}
        </span>
      </div>
      <div className="relative h-44 overflow-hidden bg-white">
        <iframe
          title="Your page on your domain"
          src={preview.liveUrl}
          className="pointer-events-none absolute left-0 top-0 h-[1100px] w-[1280px] origin-top-left scale-[0.35]"
          loading="lazy"
        />
      </div>
      <p className="border-t border-neutral-100 px-3 py-2 text-xs text-neutral-500">
        {suggested ? `With Starter this page lives on your own domain, e.g. ${domain}.` : `With Starter this exact page goes live on ${domain}.`}
      </p>
    </div>
  );
}

async function track(name: "upgrade.clicked" | "subscribed") {
  await fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }).catch(() => {});
}

/** Demo checkout: logs the funnel events; no payment is taken. */
export function UpgradeDialog({ offer, preview, onClose }: { offer: Offer; preview?: DomainPreview; onClose: () => void }) {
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
            {preview ? <DomainFrame preview={preview} /> : null}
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
