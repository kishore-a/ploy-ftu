/* eslint-disable @next/next/no-img-element -- generated images in our storage bucket */
import type { ToolOutputs } from "../types";

type Ads = Extract<ToolOutputs["generateAds"], { ok: true }>;

/** First win for shops: their ads, ready to download. */
export function AdGallery({ ads }: { ads: Ads }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Your first ads</p>
        <p className="text-xs text-neutral-500">{ads.usedProductPhoto ? "Made from your real product photo" : "Made from your brand"}</p>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {ads.images.map((img, i) => (
          <a key={`${i}-${img.url}`} href={img.url} target="_blank" rel="noopener" download className="group block">
            <img src={img.url} alt={img.angle} className="aspect-[4/5] w-full rounded-lg object-cover transition group-hover:opacity-90" />
            <span className="mt-1 block truncate text-xs text-neutral-500">{img.angle}</span>
          </a>
        ))}
      </div>
      {ads.failed ? <p className="mt-2 text-xs text-amber-700">{ads.failed} ad didn&apos;t render. You can regenerate it after upgrading.</p> : null}
    </div>
  );
}
