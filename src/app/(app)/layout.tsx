import Link from "next/link";

/** Chrome for Ploy's own screens (FTU, admin). Not applied to published customer pages. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-neutral-50 font-sans text-neutral-900">
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-lg bg-neutral-900 text-sm text-white">P</span>
            Ploy
          </Link>
          <span className="text-xs text-neutral-500">Free trial · no card needed</span>
        </div>
      </header>
      {children}
    </div>
  );
}
