/**
 * Funnel dashboard: our FTU next to Ploy's real numbers, per persona, plus time-to-first-win and tool failures.
 * Demo-grade protection: ?key= must match ADMIN_KEY when it is set.
 */
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRepos } from "@/db";
import { FunnelTrendChart, type TrendSeries } from "@/components/admin/FunnelTrendChart";
import {
  computeFunnel,
  dailyFunnel,
  isInternal,
  medianSecondsBetween,
  personaOf,
  PLOY_BASELINE,
  SIX_HOURS_MS,
  type FunnelRow,
} from "@/domain/funnel";
import { getEnv } from "@/lib/env";

// Validated categorical slots 1–4 (light mode) in fixed order; mapped to Ploy's own milestone names.
const TREND_SERIES: TrendSeries[] = [
  { step: "ftu.first_input", label: "First reply", color: "#2a78d6" },
  { step: "first_win.shown", label: "Built & showed work", color: "#eb6834" },
  { step: "published", label: "Published", color: "#1baf7a" },
  { step: "upgrade.clicked", label: "Upgrade clicked", color: "#eda100" },
];
const TREND_DAYS = 14;

export const instant = false;

const STEP_LABEL: Record<string, string> = {
  "ftu.opened": "Opened",
  "ftu.first_input": "First input",
  "research.done": "Research done",
  "profile.confirmed": "Profile saved",
  "goal.chosen": "Goal chosen",
  "first_win.shown": "First win shown",
  published: "Published",
  "upgrade.shown": "Upgrade offered",
  "upgrade.clicked": "Upgrade clicked",
  subscribed: "Subscribed",
};
const PERSONAS = ["shop", "saas", "local", "content"] as const;
const DAYS = 30;

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-neutral-100">
      <div className="h-2 rounded-full bg-neutral-900" style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

function FunnelTable({ rows }: { rows: FunnelRow[] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-neutral-400">
          <th className="py-2 font-medium">Step</th>
          <th className="py-2 font-medium">Workspaces</th>
          <th className="w-1/3 py-2 font-medium">Ours</th>
          <th className="py-2 text-right font-medium">Ours %</th>
          <th className="py-2 text-right font-medium">Ploy today %</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.step} className="border-t border-neutral-100">
            <td className="py-2.5">{STEP_LABEL[r.step]}</td>
            <td className="py-2.5 tabular-nums">{r.workspaces}</td>
            <td className="py-2.5 pr-4">
              <Bar pct={r.pctOfStart} />
            </td>
            <td className="py-2.5 text-right tabular-nums">{r.pctOfStart}%</td>
            <td className="py-2.5 text-right tabular-nums text-neutral-500">{PLOY_BASELINE[r.step] !== undefined ? `${PLOY_BASELINE[r.step]}%` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function AdminPage(props: PageProps<"/admin">) {
  await connection(); // live data: render per request, never prerender
  const { key } = await props.searchParams;
  const adminKey = getEnv().adminKey;
  // Production without ADMIN_KEY: hidden. With a key: must match. Local dev without a key: open.
  if (adminKey ? key !== adminKey : getEnv().isProd) notFound();

  const all = await getRepos().events.list(DAYS * 24 * 60 * 60 * 1000);
  // Same cohort definition as Ploy's chart: internal (team/test) runs excluded, milestones within 6h of opening.
  const internal = isInternal(all);
  const events = all.filter((e) => !e.workspaceId || !internal.has(e.workspaceId));
  const window = { windowMs: SIX_HOURS_MS };
  const overall = computeFunnel(events, window);
  const personas = personaOf(events);
  const byPersona = PERSONAS.map((p) => {
    const rows = computeFunnel(events.filter((e) => e.workspaceId && personas.get(e.workspaceId) === p), window);
    return { persona: p, rows };
  });
  const medianTtv = medianSecondsBetween(events, "ftu.first_input", "first_win.shown");
  const failures = events.filter((e) => e.name === "tool.failed").slice(-15).reverse();
  const daily = dailyFunnel(events, {
    steps: TREND_SERIES.map((s) => s.step),
    windowMs: SIX_HOURS_MS,
    endDate: new Date().toISOString().slice(0, 10),
    days: TREND_DAYS,
  });

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">FTU funnel</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Same definition as Ploy&apos;s chart: % of FTU starts reaching each milestone <strong>within 6h</strong>, internal runs
          excluded ({internal.size} hidden). Last {DAYS} days. &ldquo;Ploy today&rdquo; is their September chart.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="FTU starts" value={String(overall[0].workspaces)} />
        <Stat label="Median time to first win" value={medianTtv === null ? "—" : `${Math.round(medianTtv)}s`} />
        <Stat label="Published within 6h" value={`${overall.find((r) => r.step === "published")?.pctOfStart ?? 0}%`} />
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="font-semibold">Milestones: % of daily starts (log scale, like Ploy&apos;s chart)</h2>
        <p className="mb-4 mt-1 text-xs text-neutral-500">Last {TREND_DAYS} days. Gaps are days with no starts.</p>
        <FunnelTrendChart days={daily} series={TREND_SERIES} />
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="mb-2 font-semibold">All personas</h2>
        <FunnelTable rows={overall} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {byPersona.map(({ persona, rows }) => (
          <div key={persona} className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="mb-3 font-semibold capitalize">{persona}</h2>
            <ul className="space-y-1.5 text-sm">
              {rows
                .filter((r) => ["profile.confirmed", "first_win.shown", "published", "upgrade.clicked"].includes(r.step))
                .map((r) => (
                  <li key={r.step} className="flex justify-between">
                    <span className="text-neutral-600">{STEP_LABEL[r.step]}</span>
                    <span className="tabular-nums">{r.workspaces}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">Recent tool failures (each one degraded gracefully)</h2>
        {failures.length ? (
          <ul className="space-y-1.5 text-sm">
            {failures.map((f) => (
              <li key={f.id} className="flex flex-wrap gap-x-3 text-neutral-600">
                <span className="font-medium text-neutral-900">{String(f.props.tool)}</span>
                <span>{String(f.props.reason)}</span>
                <span className="text-neutral-400">{new Date(f.createdAt).toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No failures yet.</p>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <p className="text-xs uppercase tracking-wide text-neutral-400">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
