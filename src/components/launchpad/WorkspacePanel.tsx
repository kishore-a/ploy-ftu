/* eslint-disable @next/next/no-img-element -- remote brand logo */
import type { Brand, Source } from "@/lib/schemas";
import type { WorkspaceSnapshot } from "@/lib/snapshot";
import { PERSONA_LABEL } from "./types";

const STEPS = [
  { key: "read", label: "Read", donePhases: ["goal", "build", "launch", "done"] },
  { key: "make", label: "Make", donePhases: ["launch", "done"] },
  { key: "live", label: "Go live", donePhases: ["done"] },
] as const;

export function ProgressSteps({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const live = Boolean(snapshot.page?.publishedAt);
  return (
    <ol className="flex gap-2 text-xs">
      {STEPS.map((s, i) => {
        const done = s.key === "live" ? live : (s.donePhases as readonly string[]).includes(snapshot.phase);
        return (
          <li key={s.key} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 ${done ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"}`}>
            <span className="font-semibold">{i + 1}</span> {s.label}
          </li>
        );
      })}
    </ol>
  );
}

const SOURCE_STYLE: Record<Source, string> = {
  scraped: "bg-emerald-50 text-emerald-700",
  inferred: "bg-amber-50 text-amber-700",
  asked: "bg-sky-50 text-sky-700",
};
const SOURCE_LABEL: Record<Source, string> = { scraped: "From your site", inferred: "My guess", asked: "You told me" };

function Badge({ source }: { source?: Source }) {
  if (!source) return null;
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${SOURCE_STYLE[source]}`}>{SOURCE_LABEL[source]}</span>;
}

function Row({ label, source, children }: { label: string; source?: Source; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-neutral-100 py-2.5 first:border-t-0">
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-neutral-400">{label}</p>
        <div className="mt-0.5 text-sm">{children}</div>
      </div>
      <Badge source={source} />
    </div>
  );
}

/** Brand guidelines, with where each fact came from (scraped / inferred / asked). */
export function BrandCard({ brand, persona }: { brand: Brand; persona: WorkspaceSnapshot["persona"] }) {
  // Brands often repeat a colour across roles: show each colour once.
  const swatches = [...new Set([brand.colors.primary, brand.colors.secondary, brand.colors.accent, brand.colors.background].filter((c): c is string => Boolean(c)).map((c) => c.toLowerCase()))];
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-3">
        {brand.logoUrl ? <img src={brand.logoUrl} alt="" className="h-8 max-w-[120px] object-contain" /> : null}
        <p className="font-semibold">{brand.businessName}</p>
      </div>
      {persona ? (
        <Row label="Business type" source={brand.sources.persona}>
          {PERSONA_LABEL[persona]}
        </Row>
      ) : null}
      {brand.oneLiner ? (
        <Row label="What you do" source={brand.sources.oneLiner}>
          {brand.oneLiner}
        </Row>
      ) : null}
      <Row label="Colours" source={brand.sources.colors}>
        <span className="flex gap-1.5">
          {swatches.map((c) => (
            <span key={c} title={c} className="size-5 rounded-full border border-neutral-200" style={{ background: c }} />
          ))}
        </span>
      </Row>
      {brand.fonts.heading ? (
        <Row label="Fonts" source={brand.sources.fonts}>
          {[brand.fonts.heading, brand.fonts.body].filter((f, i, a) => f && a.indexOf(f) === i).join(" / ")}
        </Row>
      ) : null}
      {brand.audience ? (
        <Row label="Audience" source={brand.sources.audience}>
          {brand.audience}
        </Row>
      ) : null}
      {brand.tone ? (
        <Row label="Voice" source={brand.sources.tone}>
          {brand.tone}
        </Row>
      ) : null}
      {brand.products.length ? (
        <Row label="Products" source={brand.sources.products}>
          {brand.products.slice(0, 3).map((p) => p.name).join(", ")}
          {brand.products.length > 3 ? ` +${brand.products.length - 3}` : ""}
        </Row>
      ) : null}
    </div>
  );
}

export function WorkspacePanel({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  return (
    <aside className="space-y-4">
      <ProgressSteps snapshot={snapshot} />
      {snapshot.brand ? (
        <>
          <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Brand guidelines</p>
          <BrandCard brand={snapshot.brand} persona={snapshot.persona} />
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-neutral-300 p-6 text-sm text-neutral-500">
          Your brand guidelines (logo, colours, fonts, voice) will appear here as I learn about your business.
        </div>
      )}
      {snapshot.goalLabel ? (
        <p className="text-sm text-neutral-600">
          <span className="text-neutral-400">30-day goal:</span> {snapshot.goalLabel}
        </p>
      ) : null}
    </aside>
  );
}
