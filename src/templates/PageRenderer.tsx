/* eslint-disable @next/next/no-img-element -- remote brand logo */
import type { CSSProperties } from "react";
import type { Brand, PageContent, PageSection } from "@/lib/schemas";
import { CTA, ComparisonTable, Contact, Features, Gallery, Hero } from "./sections";
import { brandTheme, googleFontsHref } from "./theme";

function Section({ s, businessName }: { s: PageSection; businessName: string }) {
  switch (s.type) {
    case "hero":
      return <Hero s={s} />;
    case "features":
      return <Features s={s} />;
    case "comparison":
      return <ComparisonTable s={s} us={businessName} />;
    case "gallery":
      return <Gallery s={s} />;
    case "contact":
      return <Contact s={s} />;
    case "cta":
      return <CTA s={s} />;
  }
}

/** Renders any page kind from structured content + brand. Same renderer for preview cards and the live URL. */
export function PageRenderer({ content, brand, draft = false }: { content: PageContent; brand: Brand; draft?: boolean }) {
  const theme = brandTheme(brand);
  const fontsHref = googleFontsHref(theme.fonts);
  return (
    <div
      style={theme.vars as CSSProperties}
      className="min-h-screen bg-[var(--brand-bg)] font-[family-name:var(--font-body)] text-[var(--brand-text)]"
    >
      {fontsHref ? <link rel="stylesheet" href={fontsHref} /> : null}
      {draft ? (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">Draft preview: only you can see this until you publish.</div>
      ) : null}
      <header className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-6">
        {brand.logoUrl ? (
          <img src={brand.logoUrl} alt={brand.businessName} className="h-9 w-auto max-w-[180px] object-contain" />
        ) : (
          <span className="font-[family-name:var(--font-heading)] text-xl font-semibold">{brand.businessName}</span>
        )}
      </header>
      <main>
        {content.sections.map((s, i) => (
          <Section key={i} s={s} businessName={brand.businessName} />
        ))}
      </main>
      <footer className="px-6 py-10 text-center text-xs opacity-50">
        © {brand.businessName} · Made with Ploy
      </footer>
    </div>
  );
}
