import { CheckIcon, CircleAlertIcon } from "lucide-react";
import { Shimmer } from "@/components/ai-elements/shimmer";

/** One compact line per tool step: shimmering while running, a check when done, amber when it fell back. */
export function StatusRow({ state, label, detail }: { state: "running" | "done" | "failed"; label: string; detail?: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-0.5 shrink-0">
        {state === "running" ? (
          <span className="block size-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        ) : state === "done" ? (
          <CheckIcon className="size-4 text-emerald-600" />
        ) : (
          <CircleAlertIcon className="size-4 text-amber-600" />
        )}
      </span>
      <span>
        {state === "running" ? <Shimmer>{label}</Shimmer> : <span className="font-medium">{label}</span>}
        {detail ? <span className="block text-neutral-500">{detail}</span> : null}
      </span>
    </div>
  );
}
