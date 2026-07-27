import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Docs — Miadi",
  description: "Every documentation surface in the Miadi platform.",
}

interface DocsSurface {
  href: string
  label: string
  desc: string
  accent: "amber" | "emerald" | "neutral"
}

const SURFACES: DocsSurface[] = [
  {
    href: "/docs/mino-ritual",
    label: "The Mino Session Ritual",
    desc: "How the STC steering seat opens, works, and closes a day — four movements walked sunwise, a primer that costs one paste, and the rebuild gate that keeps a finished-sounding report honest.",
    accent: "emerald",
  },
  {
    href: "/docs/webweave",
    label: "Webweave",
    desc: "The terminal\u2194Simplenote bridge. Simplenote publishes no API, so the Python package drives real Chrome and treats a note as if there were one; @miadi/webweave is the typed boundary in front of it, wrapping the one verb that is proven.",
    accent: "emerald",
  },
  {
    href: "/docs/miadi-agent",
    label: "Miadi-Agent",
    desc: "The runtime identity — boundary, ownership split, and the phase-1 contract surface. Navigator, Tide cockpit, terminal-iOS, and Storyweaver live under it.",
    accent: "amber",
  },
  {
    href: "/docs/mighty-eagle",
    label: "MightyEagle",
    desc: "The phase that made the runtime real — daemon topology, webhook ingress, capability tiers, receipted delegation, the Yaupon device, and the package substrate.",
    accent: "emerald",
  },
  {
    href: "/docs/kids",
    label: "Kids",
    desc: "Playful, interactive explanations of agents, narrative lattices, and how the platform thinks.",
    accent: "neutral",
  },
  {
    href: "/docs/usage",
    label: "Usage",
    desc: "Workflows, the workflow dashboard, and provider usage guides.",
    accent: "neutral",
  },
  {
    href: "/docs/apis",
    label: "APIs",
    desc: "Platform API reference.",
    accent: "neutral",
  },
  {
    href: "/docs/assembly-signal",
    label: "Assembly Signal",
    desc: "The assembly signal portal.",
    accent: "neutral",
  },
  {
    href: "/docs/narrative-performance",
    label: "Narrative Performance",
    desc: "Narrative performance surfaces and instrumentation.",
    accent: "neutral",
  },
  {
    href: "/docs/key-navigation-components",
    label: "Key Navigation Components",
    desc: "The navigation components of the narrative group database.",
    accent: "neutral",
  },
]

/** Literal class lookup — never interpolated. */
const ACCENT: Record<DocsSurface["accent"], { border: string; text: string }> = {
  amber: { border: "hover:border-amber-500/60", text: "group-hover:text-amber-400" },
  emerald: { border: "hover:border-emerald-500/60", text: "group-hover:text-emerald-400" },
  neutral: { border: "hover:border-neutral-500", text: "group-hover:text-neutral-100" },
}

export default function DocsIndexPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <header className="mb-10">
          <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-3">
            Docs
          </h1>
          <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
            Every documentation surface in the platform. The first two are the runtime family: one describes
            what the runtime is, the other what it did.
          </p>
        </header>

        <div className="space-y-3">
          {SURFACES.map((s) => {
            const accent = ACCENT[s.accent]
            return (
              <Link key={s.href} href={s.href} className="block group">
                <div
                  className={`bg-neutral-900 border border-neutral-700 ${accent.border} rounded-xl p-5 transition-all active:scale-[0.98]`}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className={`font-mono font-semibold text-base ${accent.text} transition-colors`}>
                        {s.label}
                      </div>
                      <div className="text-sm text-neutral-500 mt-1 leading-relaxed">{s.desc}</div>
                      <div className="font-mono text-xs text-neutral-700 mt-2">{s.href}</div>
                    </div>
                    <span className="text-neutral-600 group-hover:text-neutral-300 transition-colors text-xl">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </main>
  )
}
