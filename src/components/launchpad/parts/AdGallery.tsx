/* eslint-disable @next/next/no-img-element -- generated images in our storage bucket, brand logos */
import { BookmarkIcon, HeartIcon, MessageCircleIcon, SendIcon } from "lucide-react";
import type { ToolOutputs } from "../types";

type Ads = Extract<ToolOutputs["generateAds"], { ok: true }>;

/** Creative feature B: each ad shown as it would appear in a social feed — "what my customers will see", not a PNG. */
function FeedPost({ url, angle, ads }: { url: string; angle: string; ads: Ads }) {
  const handle = ads.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return (
    <figure className="w-[200px] shrink-0 snap-start sm:w-auto sm:flex-1 sm:min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white text-[11px] shadow-sm">
      <header className="flex items-center gap-2 px-2.5 py-2">
        <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-full border border-neutral-200 bg-white">
          {ads.logoUrl ? (
            <img src={ads.logoUrl} alt="" className="size-full object-contain p-0.5" />
          ) : (
            <span className="font-semibold">{ads.businessName.slice(0, 1)}</span>
          )}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-semibold">{handle}</span>
          <span className="block text-neutral-500">Sponsored</span>
        </span>
      </header>
      <a href={url} target="_blank" rel="noopener" download>
        <img src={url} alt={angle} className="aspect-[4/5] w-full object-cover" />
      </a>
      <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50 px-2.5 py-1.5 font-semibold">
        Shop now <span aria-hidden>›</span>
      </div>
      <div className="flex items-center gap-2.5 px-2.5 pt-2 text-neutral-700">
        <HeartIcon className="size-4" />
        <MessageCircleIcon className="size-4" />
        <SendIcon className="size-4" />
        <BookmarkIcon className="ml-auto size-4" />
      </div>
      <figcaption className="px-2.5 pb-2.5 pt-1.5 leading-snug">
        <span className="font-semibold">{handle}</span> {ads.headline}
        <span className="mt-1 block text-neutral-500">{angle}</span>
      </figcaption>
    </figure>
  );
}

export function AdGallery({ ads }: { ads: Ads }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">Your ads, as your customers will see them</p>
        <p className="text-xs text-neutral-500">{ads.usedProductPhoto ? "Made from your real product photo" : "Made from your brand"}</p>
      </div>
      <div className="-mx-1 mt-3 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {ads.images.map((img, i) => (
          <FeedPost key={`${i}-${img.url}`} url={img.url} angle={img.angle} ads={ads} />
        ))}
      </div>
      {ads.failed ? <p className="mt-2 text-xs text-amber-700">{ads.failed} ad didn&apos;t render. You can regenerate it after upgrading.</p> : null}
    </div>
  );
}
