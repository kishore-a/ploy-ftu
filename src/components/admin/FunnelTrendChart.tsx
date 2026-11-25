"use client";

/**
 * Daily % of (non-internal) FTU starts reaching each milestone within 6h — the same shape as Ploy's own chart.
 * Log y-axis with a 0.1% floor (like theirs) so small steps stay visible; days with no starts are gaps, not zeros.
 * Palette: validated categorical slots 1–4 (light); contrast relief via direct end labels + the funnel table.
 */
import { useState } from "react";
import type { DailyPoint } from "@/domain/funnel";

export type TrendSeries = { step: string; label: string; color: string };

const W = 760;
const H = 300;
const PAD = { top: 16, right: 120, bottom: 28, left: 52 };
const TICKS = [0.1, 1, 10, 100];
const FLOOR = 0.1;

const y = (pct: number) => {
  const v = Math.log10(Math.max(pct, FLOOR));
  const t = (v - Math.log10(FLOOR)) / (Math.log10(100) - Math.log10(FLOOR));
  return PAD.top + (1 - t) * (H - PAD.top - PAD.bottom);
};

export function FunnelTrendChart({ days, series }: { days: DailyPoint[]; series: TrendSeries[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plotW = W - PAD.left - PAD.right;
  const x = (i: number) => PAD.left + (days.length <= 1 ? plotW / 2 : (i / (days.length - 1)) * plotW);

  // Split each series into runs of consecutive days that had starts (gaps where opened = 0).
  const paths = series.map((s) => {
    let d = "";
    let drawing = false;
    days.forEach((day, i) => {
      if (day.opened === 0) {
        drawing = false;
        return;
      }
      d += `${drawing ? "L" : "M"}${x(i).toFixed(1)},${y(day.pct[s.step] ?? 0).toFixed(1)}`;
      drawing = true;
    });
    return d;
  });
  const lastWithData = [...days.keys()].reverse().find((i) => days[i].opened > 0);
  const hovered = hover === null ? null : days[hover];

  // End labels: sort by height and push apart so equal values never overlap (min 13px between baselines).
  const endLabels =
    lastWithData === undefined
      ? []
      : series
          .map((s) => ({ s, y: y(days[lastWithData].pct[s.step] ?? 0) + 4 }))
          .sort((a, b) => a.y - b.y)
          .reduce<{ s: TrendSeries; y: number }[]>((acc, l) => {
            const prev = acc.at(-1);
            acc.push(prev && l.y - prev.y < 13 ? { ...l, y: prev.y + 13 } : l);
            return acc;
          }, []);

  return (
    <div className="relative">
      <ul className="mb-3 flex flex-wrap gap-4 text-xs text-neutral-600">
        {series.map((s) => (
          <li key={s.step} className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Daily percentage of FTU starts reaching each milestone within 6 hours"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((px - PAD.left) / plotW) * (days.length - 1));
          setHover(i >= 0 && i < days.length ? i : null);
        }}
      >
        {TICKS.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#e7e5e4" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-neutral-500 text-[11px]">
              {t}%
            </text>
          </g>
        ))}
        {days.map((d, i) =>
          i % Math.ceil(days.length / 7) === 0 || i === days.length - 1 ? (
            <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle" className="fill-neutral-500 text-[11px]">
              {new Date(`${d.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
            </text>
          ) : null,
        )}
        {series.map((s, si) => (
          <path key={s.step} d={paths[si]} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {series.map((s) =>
          days.map((d, i) =>
            d.opened > 0 ? <circle key={`${s.step}-${d.date}`} cx={x(i)} cy={y(d.pct[s.step] ?? 0)} r={3} fill={s.color} stroke="#fff" strokeWidth={1.5} /> : null,
          ),
        )}
        {lastWithData !== undefined
          ? endLabels.map(({ s, y: ly }) => (
              <text key={`label-${s.step}`} x={x(lastWithData) + 8} y={ly} className="fill-neutral-700 text-[11px]">
                {s.label}
              </text>
            ))
          : null}
        {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="#a8a29e" strokeDasharray="3 3" /> : null}
      </svg>
      {hovered ? (
        <div className="pointer-events-none absolute right-2 top-10 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs shadow">
          <p className="font-semibold">
            {hovered.date} · {hovered.opened} start{hovered.opened === 1 ? "" : "s"}
          </p>
          {hovered.opened === 0 ? (
            <p className="text-neutral-500">No starts this day</p>
          ) : (
            series.map((s) => (
              <p key={s.step} className="flex items-center gap-1.5 text-neutral-700">
                <span className="inline-block size-2 rounded-full" style={{ background: s.color }} />
                {s.label}: {hovered.pct[s.step] ?? 0}%
              </p>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
