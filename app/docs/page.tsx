import Link from "next/link"
import { AtlasMap } from "./_components/atlas-map"
import {
  SURFACES,
  ACCENT_CARD,
  GROUP_META,
  GROUP_ORDER,
  type SurfaceGroup,
} from "./_data/surfaces"

export const metadata = {
  title: "Docs — Miadi",
  description: "The Miadi platform, as a map you can walk: runtime, phase, chronicles, voice.",
}

export default function DocsIndexPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <header className="mb-8 md:mb-10">
          <h1 className="mb-3 text-balance font-mono text-2xl font-bold tracking-tight md:text-3xl lg:text-4xl">
            The Atlas
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-neutral-400 md:text-lg">
            Every documentation surface in the platform, drawn as one map. Start at the centre and
            follow a thread — the runtime and the phase that made it real, the chronicles and the
            voice that are alive right now, and the foundations underneath.
          </p>
        </header>

        {/* The interactive entry: land here, pick a thread. */}
        <section aria-label="Platform map" className="mb-4 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-3 md:p-6">
          <AtlasMap />
        </section>
        <p className="mb-12 text-center font-mono text-xs text-neutral-600">
          tap a node to enter · the centre is the platform
        </p>

        {/* The full index, grouped — the accessible path to the same places. */}
        <div className="space-y-10">
          {GROUP_ORDER.map((group: SurfaceGroup) => {
            const meta = GROUP_META[group]
            const items = SURFACES.filter((s) => s.group === group)
            return (
              <section key={group}>
                <div className="mb-3 flex items-baseline gap-3">
                  <h2 className="font-mono text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    {meta.label}
                  </h2>
                  <span className="text-xs text-neutral-600">{meta.note}</span>
                </div>
                <div className="space-y-3">
                  {items.map((s) => {
                    const accent = ACCENT_CARD[s.accent]
                    return (
                      <Link key={s.id} href={s.href} className="group block">
                        <div
                          className={`rounded-xl border border-neutral-700 bg-neutral-900 p-5 transition-all active:scale-[0.98] ${accent.border}`}
                        >
                          <div className="flex items-center gap-4">
                            <span className="text-2xl" aria-hidden="true">
                              {s.glyph}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-mono text-base font-semibold transition-colors ${accent.text}`}
                                >
                                  {s.label}
                                </span>
                                {s.status && (
                                  <span className="rounded-full border border-neutral-700 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-neutral-500">
                                    {s.status}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-sm leading-relaxed text-neutral-500">
                                {s.desc}
                              </div>
                              <div className="mt-2 font-mono text-xs text-neutral-700">{s.href}</div>
                            </div>
                            <span className="text-xl text-neutral-600 transition-colors group-hover:text-neutral-300">
                              →
                            </span>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </main>
  )
}
