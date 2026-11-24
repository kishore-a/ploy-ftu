"use client";

import { ExternalLinkIcon, RocketIcon } from "lucide-react";
import type { ToolOutputs } from "../types";

type Page = Extract<ToolOutputs["createPage"], { ok: true }>;

const KIND_LABEL = { site: "Your website", landing: "Your landing page", comparison: "Your comparison page" } as const;

/** The draft page, with a live preview and the one-tap publish. */
export function PageCard({ page, published, onPublish, busy }: { page: Page; published: boolean; onPublish: () => void; busy: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="relative h-56 overflow-hidden border-b border-neutral-100 bg-neutral-50">
        <iframe
          title="Page preview"
          src={page.previewUrl}
          className="pointer-events-none absolute left-0 top-0 h-[900px] w-[1280px] origin-top-left scale-[0.42] sm:scale-50"
          loading="lazy"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-semibold">{KIND_LABEL[page.kind]}</p>
          <a href={page.previewUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:underline">
            Open full preview <ExternalLinkIcon className="size-3" />
          </a>
        </div>
        {published ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">Live</span>
        ) : (
          <button
            type="button"
            onClick={onPublish}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
          >
            <RocketIcon className="size-4" /> Publish
          </button>
        )}
      </div>
    </div>
  );
}
