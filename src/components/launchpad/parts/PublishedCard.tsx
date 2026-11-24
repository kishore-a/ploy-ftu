"use client";

import { CopyIcon, ExternalLinkIcon, PartyPopperIcon } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

export function PublishedCard({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  // Server snapshot is "" and the client reads window: no hydration mismatch, no effect + setState.
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  const absolute = `${origin}${url}`;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
      <PartyPopperIcon className="size-5 text-emerald-700" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-emerald-900">You&apos;re live</p>
        <p className="truncate text-sm text-emerald-800">{absolute}</p>
      </div>
      <button
        type="button"
        onClick={() => navigator.clipboard.writeText(absolute).then(() => setCopied(true))}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 px-3 py-1.5 text-xs font-medium text-emerald-900"
      >
        <CopyIcon className="size-3" /> {copied ? "Copied" : "Copy link"}
      </button>
      <a href={url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white">
        Open <ExternalLinkIcon className="size-3" />
      </a>
    </div>
  );
}
