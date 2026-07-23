/**
 * The docs surface registry — single source of truth for both the interactive
 * Atlas map (`_components/atlas-map.tsx`) and the grouped surface cards on the
 * `/docs` landing. A surface with `x`/`y` appears on the map constellation;
 * every surface appears as a card.
 *
 * Accent classes are declared as literal-string records (ACCENT_NODE /
 * ACCENT_CARD) — never interpolated — matching the mighty-eagle convention so
 * Tailwind can see every class at build time.
 */

export type AccentKey = "amber" | "emerald" | "violet" | "sky" | "rose" | "teal" | "slate"

export type SurfaceGroup = "runtime" | "living" | "foundation"

export interface DocsSurface {
  id: string
  href: string
  label: string
  glyph: string
  /** One line, shown under the node on the map. */
  tagline: string
  /** Fuller sentence, shown on the card. */
  desc: string
  accent: AccentKey
  group: SurfaceGroup
  /** "live" = a running product surface; "new" = freshly documented capability. */
  status?: "live" | "new"
  /** Connector stroke colour on the map (inline, not a Tailwind class). */
  hex: string
  /** Map position in percent of the constellation box. Absent = card-only. */
  x?: number
  y?: number
}

/** The hub every connector radiates from. Not a nav target. */
export const HUB = { x: 50, y: 47, label: "Miadi", glyph: "✦" } as const

export const SURFACES: DocsSurface[] = [
  // ── Runtime family ──────────────────────────────────────────────────────
  {
    id: "miadi-agent",
    href: "/docs/miadi-agent",
    label: "Miadi-Agent",
    glyph: "◆",
    tagline: "The runtime identity",
    desc: "The runtime boundary, ownership split, and phase-1 contract surface. Navigator, Tide cockpit, terminal-iOS, and Storyweaver live under it.",
    accent: "amber",
    group: "runtime",
    hex: "#d4a843",
    x: 27,
    y: 18,
  },
  {
    id: "mighty-eagle",
    href: "/docs/mighty-eagle",
    label: "MightyEagle",
    glyph: "🦅",
    tagline: "The phase that made it real",
    desc: "The deployed herd runtime — daemon topology, webhook ingress, capability tiers, receipted delegation, the Yaupon device, and the package substrate.",
    accent: "emerald",
    group: "runtime",
    hex: "#34d399",
    x: 73,
    y: 18,
  },
  // ── Living surfaces ─────────────────────────────────────────────────────
  {
    id: "chronicle",
    href: "/chronicle",
    label: "Chronicles",
    glyph: "🌀",
    tagline: "The episode ledger, alive",
    desc: "The interactive episode ledger — the lineage web, episode rooms, and the miadi-chronicle:// DSL. This is the living record of what the herd has done.",
    accent: "violet",
    group: "living",
    status: "live",
    hex: "#a78bfa",
    x: 13,
    y: 50,
  },
  {
    id: "voice",
    href: "/docs/voice",
    label: "Voice",
    glyph: "🔊",
    tagline: "Personas that speak",
    desc: "The @miadi/voice pipeline — personas, TTS generation, the review ledger, and the listening portal where Mia and Miette are heard, not only read.",
    accent: "sky",
    group: "living",
    status: "new",
    hex: "#38bdf8",
    x: 87,
    y: 50,
  },
  // ── Foundations ─────────────────────────────────────────────────────────
  {
    id: "narrative-performance",
    href: "/docs/narrative-performance",
    label: "Narrative",
    glyph: "🎭",
    tagline: "Story instrumentation",
    desc: "Narrative-performance surfaces and instrumentation — the sliders and signals that shape how a story is told.",
    accent: "rose",
    group: "foundation",
    hex: "#fb7185",
    x: 30,
    y: 81,
  },
  {
    id: "kids",
    href: "/docs/kids",
    label: "Kids",
    glyph: "🧒",
    tagline: "Playful explanations",
    desc: "Playful, interactive explanations of agents, narrative lattices, and how the platform thinks.",
    accent: "teal",
    group: "foundation",
    hex: "#2dd4bf",
    x: 50,
    y: 87,
  },
  {
    id: "apis",
    href: "/docs/apis",
    label: "APIs",
    glyph: "🧩",
    tagline: "Platform reference",
    desc: "Platform API reference — the OpenAPI surfaces and the narrative-bridge contracts.",
    accent: "slate",
    group: "foundation",
    hex: "#94a3b8",
    x: 70,
    y: 81,
  },
  // ── Card-only surfaces (not on the constellation) ───────────────────────
  {
    id: "usage",
    href: "/docs/usage",
    label: "Usage",
    glyph: "⚙",
    tagline: "Workflows & providers",
    desc: "Workflows, the workflow dashboard, and provider usage guides.",
    accent: "slate",
    group: "foundation",
    hex: "#94a3b8",
  },
  {
    id: "assembly-signal",
    href: "/docs/assembly-signal",
    label: "Assembly Signal",
    glyph: "📡",
    tagline: "The signal portal",
    desc: "The assembly-signal portal — event story systems and their acceptance baseline.",
    accent: "slate",
    group: "foundation",
    hex: "#94a3b8",
  },
  {
    id: "key-navigation-components",
    href: "/docs/key-navigation-components",
    label: "Navigation Components",
    glyph: "🧭",
    tagline: "The narrative-group DB",
    desc: "The key navigation components of the narrative-group database.",
    accent: "slate",
    group: "foundation",
    hex: "#94a3b8",
  },
]

export const MAP_SURFACES = SURFACES.filter((s) => s.x != null && s.y != null)

export const GROUP_META: Record<SurfaceGroup, { label: string; note: string }> = {
  runtime: { label: "Runtime family", note: "what the runtime is, and what it did" },
  living: { label: "Living surfaces", note: "records that move while you watch" },
  foundation: { label: "Foundations", note: "reference, story, and play" },
}

export const GROUP_ORDER: SurfaceGroup[] = ["runtime", "living", "foundation"]

/** Node chrome on the Atlas map. Literal classes only. */
export const ACCENT_NODE: Record<
  AccentKey,
  { border: string; text: string; ring: string }
> = {
  amber: { border: "border-amber-500/40 hover:border-amber-400", text: "text-amber-300", ring: "bg-amber-400" },
  emerald: { border: "border-emerald-500/40 hover:border-emerald-400", text: "text-emerald-300", ring: "bg-emerald-400" },
  violet: { border: "border-violet-500/40 hover:border-violet-400", text: "text-violet-300", ring: "bg-violet-400" },
  sky: { border: "border-sky-500/40 hover:border-sky-400", text: "text-sky-300", ring: "bg-sky-400" },
  rose: { border: "border-rose-500/40 hover:border-rose-400", text: "text-rose-300", ring: "bg-rose-400" },
  teal: { border: "border-teal-500/40 hover:border-teal-400", text: "text-teal-300", ring: "bg-teal-400" },
  slate: { border: "border-slate-500/40 hover:border-slate-400", text: "text-slate-300", ring: "bg-slate-400" },
}

/** Card chrome on the landing grid. Literal classes only. */
export const ACCENT_CARD: Record<AccentKey, { border: string; text: string }> = {
  amber: { border: "hover:border-amber-500/60", text: "group-hover:text-amber-400" },
  emerald: { border: "hover:border-emerald-500/60", text: "group-hover:text-emerald-400" },
  violet: { border: "hover:border-violet-500/60", text: "group-hover:text-violet-400" },
  sky: { border: "hover:border-sky-500/60", text: "group-hover:text-sky-400" },
  rose: { border: "hover:border-rose-500/60", text: "group-hover:text-rose-400" },
  teal: { border: "hover:border-teal-500/60", text: "group-hover:text-teal-400" },
  slate: { border: "hover:border-slate-500/60", text: "group-hover:text-slate-400" },
}
