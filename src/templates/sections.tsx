/* eslint-disable @next/next/no-img-element -- remote, user-specific images (brand logos, generated ads) */
/**
 * Reusable page sections. Every published page (site, landing, comparison) is composed from these,
 * styled only through the brand CSS variables set by PageRenderer.
 */
import type { PageSection } from "@/lib/schemas";

type Of<T extends PageSection["type"]> = Extract<PageSection, { type: T }>;

const heading = "font-[family-name:var(--font-heading)] font-semibold tracking-tight";
const button =
  "inline-flex items-center rounded-full bg-[var(--brand-primary)] px-6 py-3 text-sm font-semibold text-[var(--brand-on-primary)] transition hover:opacity-90";

export function Hero({ s }: { s: Of<"hero"> }) {
  const text = (
    <>
      <h1 className={`${heading} text-4xl leading-tight md:text-5xl`}>{s.headline}</h1>
      <p className="mt-4 text-lg opacity-80">{s.subheadline}</p>
      <a href="#cta" className={`${button} mt-8`}>
        {s.ctaLabel}
      </a>
    </>
  );
  // No image: a centred, full-width text hero on a soft brand-tinted band (never an empty placeholder box).
  if (!s.imageUrl) {
    return (
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[var(--brand-accent)] opacity-10" />
        <div className="relative mx-auto max-w-3xl px-6 py-20 text-center md:py-28">{text}</div>
      </section>
    );
  }
  return (
    <section className="mx-auto grid max-w-5xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
      <div>{text}</div>
      <img src={s.imageUrl} alt="" className="aspect-[4/5] w-full rounded-2xl object-cover shadow-xl" />
    </section>
  );
}

export function Features({ s }: { s: Of<"features"> }) {
  return (
    <section className="mx-auto max-w-5xl px-6 py-14">
      <h2 className={`${heading} text-3xl`}>{s.title}</h2>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {s.items.map((item) => (
          <div key={item.title} className="rounded-2xl border border-current/10 p-6">
            <h3 className={`${heading} text-lg`}>{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed opacity-80">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ComparisonTable({ s, us }: { s: Of<"comparison">; us: string }) {
  return (
    <section className="mx-auto max-w-4xl px-6 py-14">
      <div className="overflow-x-auto rounded-2xl border border-current/10">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="bg-[var(--brand-primary)] text-[var(--brand-on-primary)]">
              <th className="p-4 font-semibold">Feature</th>
              <th className="p-4 font-semibold">{us}</th>
              <th className="p-4 font-semibold">{s.competitor}</th>
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r) => (
              <tr key={r.feature} className="border-t border-current/10">
                <td className="p-4 font-medium">{r.feature}</td>
                <td className="p-4">{r.us}</td>
                <td className="p-4 opacity-80">{r.them}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs opacity-60">
        {s.sourceNote}
        {s.competitorUrl ? (
          <>
            {" "}
            (<a className="underline" href={s.competitorUrl} rel="nofollow noopener" target="_blank">source</a>)
          </>
        ) : null}
      </p>
    </section>
  );
}

export function Gallery({ s }: { s: Of<"gallery"> }) {
  return (
    <section className="mx-auto max-w-5xl px-6 py-14">
      {s.title ? <h2 className={`${heading} mb-8 text-3xl`}>{s.title}</h2> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        {s.imageUrls.map((url, i) => (
          <img key={`${i}-${url}`} src={url} alt="" className="aspect-[4/5] w-full rounded-2xl object-cover shadow" />
        ))}
      </div>
    </section>
  );
}

export function Contact({ s }: { s: Of<"contact"> }) {
  const rows = [
    ["Phone", s.phone],
    ["Email", s.email],
    ["Address", s.address],
    ["Hours", s.hours],
  ].filter((r): r is [string, string] => Boolean(r[1]));
  if (!rows.length) return null;
  return (
    <section className="mx-auto max-w-5xl px-6 py-14">
      <h2 className={`${heading} text-3xl`}>Visit us</h2>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs uppercase tracking-wide opacity-60">{label}</dt>
            <dd className="mt-1 text-lg">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CTA({ s }: { s: Of<"cta"> }) {
  return (
    <section id="cta" className="mx-auto max-w-5xl px-6 py-16">
      <div className="rounded-3xl bg-[var(--brand-primary)] px-8 py-14 text-center text-[var(--brand-on-primary)]">
        <h2 className={`${heading} text-3xl`}>{s.headline}</h2>
        <span className="mt-6 inline-flex rounded-full bg-[var(--brand-on-primary)] px-6 py-3 text-sm font-semibold text-[var(--brand-primary)]">
          {s.buttonLabel}
        </span>
      </div>
    </section>
  );
}
