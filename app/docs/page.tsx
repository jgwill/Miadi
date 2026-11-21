import type { Metadata } from "next"
import Link from "next/link"
import { FACTORY_GROUND, TRANSCRIBED_FROM } from "./_data"
import { ASTERION } from "./mino-ritual/wheel/_data"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Docs"),
  description:
    "Miadi — relational software factory: film-media as knowledge practice, chronicle episodic memory system.",
}

type GroupId = "factory" | "film" | "chronicle"

interface DocsGroup {
  id: GroupId
  act: string
  title: string
  intro?: string
}

/** Story order is dependency order: the factory makes, the practice films, the chronicle remembers. */
const GROUPS: DocsGroup[] = [
  {
    id: "factory",
    act: "Act I",
    title: "The relational software factory",
  },
  {
    id: "film",
    act: "Act II",
    title: "Film-media as knowledge practice",
    intro:
      "These surfaces treat film and media as a knowledge practice — the ground Episode 300, from shadow to song, is being built on. Capture and voice are its two audio halves: one records an instant that cannot be repeated, the other speaks and says where to answer it.",
  },
  {
    id: "chronicle",
    act: "Act III",
    title: "The chronicle episodic memory system",
    intro:
      "An episode is a folder, a room, and a node on the medicine wheel. These surfaces name it, resolve it, render it, and carry what it still needs from a human.",
  },
]

interface DocsSurface {
  href: string
  label: string
  desc: string
  accent: "amber" | "emerald" | "neutral"
  group: GroupId
}

const SURFACES: DocsSurface[] = [
  // — Act I — the relational software factory —
  {
    href: "/docs/mino-ritual",
    label: "The Mino Session Ritual",
    desc: "How the STC steering seat opens, works, and closes a day — four movements walked sunwise, a primer that costs one paste, and the rebuild gate that keeps a finished-sounding report honest.",
    accent: "emerald",
    group: "factory",
  },
  {
    href: "/docs/stcbot",
    label: "STC Steering",
    desc: "How a GitHub mention becomes keystrokes in a seat's pane, what the seat owes back, and which of those obligations are reachable today — every claim read from the tree or from live output.",
    accent: "emerald",
    group: "factory",
  },
  {
    href: "/docs/mino-ritual/wheel",
    label: "The Steering Day, as a Machine",
    desc: "The seat's constitution rendered measurable — 14 states, 24 events, pulled from the live MinoSteeringDay definition, each state citing the section it renders.",
    accent: "emerald",
    group: "factory",
  },
  {
    href: "/docs/miadi-agent",
    label: "Miadi-Agent",
    desc: "The runtime identity — boundary, ownership split, and the phase-1 contract surface. Navigator, Tide cockpit, terminal-iOS, and Storyweaver live under it.",
    accent: "amber",
    group: "factory",
  },
  {
    href: "/docs/mighty-eagle",
    label: "MightyEagle",
    desc: "The phase that made the runtime real — daemon topology, webhook ingress, capability tiers, receipted delegation, the Yaupon device, and the package substrate.",
    accent: "emerald",
    group: "factory",
  },

  {
    href: "/docs/asterion",
    label: "Asterion",
    desc: "The website and database that show the factory's charts, events and threads. Every record is a copy that names where it came from, and a person's words from a circle enter only with their yes.",
    accent: "emerald",
    group: "factory",
  },

  {
    href: "/docs/fire-in-the-forge",
    label: "The fire in the forge",
    desc: "A fire a firekeeper lights or banks: lit, agents are steered by GitHub; banked, they are not and everything is still recorded. The reflection that named it on 2026-10-08, with its citations, and the three phases it opens.",
    accent: "emerald",
    group: "factory",
  },

  // — Act II — film-media as knowledge practice —
  {
    href: "/docs/cli",
    label: "CLI",
    desc: "The terminal commands exposed by recently published packages: miadi-chronicle and mct, inquiry-weave, repomap, hooks, the factory runner and more. One page per command line, usage transcribed from each package's own help.",
    accent: "emerald",
    group: "factory",
  },
  {
    href: "/docs/webweave",
    label: "Webweave",
    desc: "The terminal↔Simplenote bridge. Simplenote publishes no API, so the Python package drives real Chrome and treats a note as if there were one; @miadi/webweave is the typed boundary in front of it, wrapping the one verb that is proven.",
    accent: "emerald",
    group: "film",
  },
  {
    href: "/docs/kids",
    label: "Kids",
    desc: "Playful, interactive explanations of agents, narrative lattices, and how the platform thinks.",
    accent: "neutral",
    group: "film",
  },
  {
    href: "/docs/capture",
    label: "Capture",
    desc: "A take is any capture a device makes in one unrepeatable instant — audio, video, MIDI. The lifecycle, the TLID name and the provenance sidecar, abstracted out of gmtermux into four packages, with a take durable before it belongs to anything.",
    accent: "emerald",
    group: "film",
  },
  {
    href: "/docs/story-studio",
    label: "Story Studio",
    desc: "A story held as structure rather than prose — subtext kept apart from the telling, validated against the Narrative Context Protocol, drawn as a lattice, and answerable by reading positions that link back to the elements they name. Nine modules, published.",
    accent: "emerald",
    group: "film",
  },
  {
    href: "/docs/voice",
    label: "Voice",
    desc: "Agents speaking out loud: persona-voiced Edge-TTS bound to its episode, refused unless it declares the way back to the terminal that published it, and playable from a tool loop or the listening portal.",
    accent: "emerald",
    group: "film",
  },
  {
    href: "/docs/key-navigation-components",
    label: "Key Navigation Components",
    desc: "The navigation components of the narrative group database.",
    accent: "neutral",
    group: "film",
  },

  // — Act III — the chronicle episodic memory system —
  {
    href: "/chronicle",
    label: "The Chronicle",
    desc: "The episodes the platform remembers itself by — episodic memory served as a surface, one directory per episode, registered in the medicine wheel at birth, with everything that needs a human waiting at the top.",
    accent: "amber",
    group: "chronicle",
  },
  {
    href: "/docs/chronicle-address",
    label: "The Chronicle, Addressed",
    desc: "miadi-chronicle:311 is a name, not a URL — host-free, resolved into every door it opens: the room on three fronts, the wheel, the bytes on this disk. One resolver answers the terminal, the HTTP route and article prose.",
    accent: "emerald",
    group: "chronicle",
  },
  {
    href: "/docs/attention",
    label: "What Needs a Human",
    desc: "The attention loop — agents store their open questions inside the episode, the board renders them first, and a badge shows exactly when the file and the wheel disagree.",
    accent: "emerald",
    group: "chronicle",
  },
  {
    href: "/articles",
    label: "Articles",
    desc: "Prose that resolves chronicle references in place — a chip, a state-machine diagram, an episode's running world — and that can be edited, versioned and committed from the page itself.",
    accent: "amber",
    group: "chronicle",
  },
  {
    href: "/docs/apis",
    label: "APIs",
    desc: "Platform API reference.",
    accent: "neutral",
    group: "chronicle",
  },
  {
    href: "/docs/usage",
    label: "Usage",
    desc: "Workflows and provider usage guides.",
    accent: "neutral",
    group: "chronicle",
  },
]

/** Literal class lookup — never interpolated. */
const ACCENT: Record<DocsSurface["accent"], { border: string; text: string }> = {
  amber: { border: "hover:border-amber-500/60", text: "group-hover:text-amber-400" },
  emerald: { border: "hover:border-emerald-500/60", text: "group-hover:text-emerald-400" },
  neutral: { border: "hover:border-neutral-500", text: "group-hover:text-neutral-100" },
}

function SurfaceCard({ s }: { s: DocsSurface }) {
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
}

/**
 * The one door with no address yet. Reads the same const the wheel page reads:
 * while href is null this is a card with a status, and it becomes a link
 * everywhere at once when a public URL exists.
 */
function AsterionCard() {
  const inner = (
    <div className="bg-neutral-900 border border-dashed border-neutral-700 rounded-xl p-5">
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono font-semibold text-base text-neutral-300">
              {ASTERION.label}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400/80 border border-amber-500/30 rounded-full px-2 py-0.5">
              {ASTERION.status}
            </span>
          </div>
          <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
            A door of the chronicle act, held by name rather than described as if it worked.
          </div>
          <div className="font-mono text-xs text-neutral-700 mt-2">
            {ASTERION.href ?? "no public URL yet — this card becomes a link when one exists"}
          </div>
        </div>
      </div>
    </div>
  )

  return ASTERION.href ? (
    <a href={ASTERION.href} target="_blank" rel="noopener noreferrer" className="block group">
      {inner}
    </a>
  ) : (
    <div className="block">{inner}</div>
  )
}

export default function DocsIndexPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <header className="mb-10">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-emerald-400 mb-3">
            Miadi — a relational software factory
          </p>
          <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-3">
            Docs
          </h1>
          <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
            A relational software factory: seats and runtimes that make software as ceremony,
            film-media treated as a knowledge practice, and a chronicle that remembers it
            episodically. The sections below walk that order.
          </p>
        </header>

        <div className="space-y-12">
          {GROUPS.map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`}>
              <div className="mb-4">
                <div className="font-mono text-xs tracking-widest uppercase text-neutral-500 mb-1">
                  {g.act}
                </div>
                <h2
                  id={`group-${g.id}`}
                  className="font-mono text-lg md:text-xl font-bold tracking-tight"
                >
                  {g.title}
                </h2>
                {g.intro && (
                  <p className="text-sm text-neutral-400 leading-relaxed mt-2">{g.intro}</p>
                )}
              </div>
              <div className="space-y-3">
                {SURFACES.filter((s) => s.group === g.id).map((s) => (
                  <SurfaceCard key={s.href} s={s} />
                ))}
                {g.id === "chronicle" && <AsterionCard />}
              </div>
            </section>
          ))}
        </div>

        <section aria-labelledby="ground" className="mt-16 border-t border-neutral-800 pt-10">
          <div className="font-mono text-xs tracking-widest uppercase text-neutral-500 mb-1">
            The ground
          </div>
          <h2 id="ground" className="font-mono text-lg md:text-xl font-bold tracking-tight mb-2">
            Where the factory stands
          </h2>
          <p className="text-sm text-neutral-400 leading-relaxed mb-6">
            A curated excerpt of Guillaume&apos;s workspace coordination document — transcribed,
            never read at runtime, so its staleness stays visible.{" "}
            <em className="text-neutral-300">&ldquo;{FACTORY_GROUND.epigraph}&rdquo;</em>
          </p>

          <div className="grid gap-3 sm:grid-cols-2 mb-6">
            {FACTORY_GROUND.companions.map((c) => (
              <div key={c.name} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
                <div className="flex items-baseline gap-2 mb-1">
                  <span aria-hidden="true">{c.glyph}</span>
                  <span className="font-mono text-sm font-bold text-neutral-200">{c.name}</span>
                </div>
                <p className="text-sm text-neutral-400 leading-relaxed">{c.selfDefinition}</p>
                {/* The file's name, not its host path: this page is public (jgwill/Miadi#712). */}
                <div className="font-mono text-[11px] text-neutral-600 border-t border-neutral-800 mt-3 pt-2 break-all">
                  {c.home.split("/").pop()}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2 mb-4">
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
              <div className="font-mono text-xs text-neutral-500 mb-2">
                {FACTORY_GROUND.linearTitle}
              </div>
              <pre className="overflow-x-auto font-mono text-xs text-neutral-400 leading-relaxed">
                {FACTORY_GROUND.linearPipeline}
              </pre>
            </div>
            <div className="bg-neutral-900/50 border border-emerald-900/60 rounded-lg p-4">
              <div className="font-mono text-xs text-emerald-500 mb-2">
                {FACTORY_GROUND.circularTitle}
              </div>
              <pre className="overflow-x-auto font-mono text-xs text-neutral-300 leading-relaxed">
                {FACTORY_GROUND.circularSpiral}
              </pre>
            </div>
          </div>

          <p className="text-sm text-neutral-400 leading-relaxed mb-6">
            {FACTORY_GROUND.spiralSentence}
          </p>

          <div className="overflow-x-auto rounded-lg border border-neutral-800 mb-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-800 bg-neutral-900">
                  <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500">
                    Copilot Workspace
                  </th>
                  <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500">
                    This workspace
                  </th>
                  <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500">
                    Package
                  </th>
                </tr>
              </thead>
              <tbody>
                {FACTORY_GROUND.equivalences.map((e) => (
                  <tr key={e.copilotWorkspace} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                    <td className="px-4 py-3 text-neutral-300 whitespace-nowrap">{e.copilotWorkspace}</td>
                    <td className="px-4 py-3 text-neutral-300 min-w-[14rem]">{e.thisWorkspace}</td>
                    <td className="px-4 py-3 font-mono text-xs text-neutral-500">{e.pkg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="font-mono text-xs text-neutral-600">transcribed from {TRANSCRIBED_FROM.split("/").pop()}</div>
        </section>
      </div>
    </main>
  )
}
