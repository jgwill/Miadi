/**
 * Facts about the story studio that do not change between requests. Everything
 * that does — which stories exist, whether they validate, which version is
 * installed — is read live by the page.
 */

export const TRANSCRIBED_ON = "2026-09-20"

export const PACKAGE_NAME = "@miadi/ncp-story-studio"

export interface StudioModule {
  subpath: string
  needs: string
  purpose: string
  /** Where it is used in the running surface. */
  usedBy: string
}

export const MODULES: StudioModule[] = [
  {
    subpath: "/schema",
    needs: "nothing",
    purpose:
      "Canonical NCP types, a zero-dependency validator that returns evidence rather than a score, and one reader for the three dialects that exist. Enums and the schema's own required lists are generated from the protocol repository with a sha256 stamp.",
    usedBy: "every route and every view",
  },
  {
    subpath: "/graph",
    needs: "nothing",
    purpose:
      "The story lattice as geometry: node positions, Bézier connectors, the three tone rings, a legend, and an SVG writer that needs no DOM.",
    usedBy: "the graph view, and anything that wants a picture server-side",
  },
  {
    subpath: "/graph/react",
    needs: "react",
    purpose: "The same layout as a client component, with keyboard-reachable nodes that describe themselves.",
    usedBy: "the studio's graph tab",
  },
  {
    subpath: "/store",
    needs: "nothing",
    purpose:
      "Story projects, the provider contract, and pure edits — every edit returns a new story and never mutates the one it was given, so undo is keeping the previous value.",
    usedBy: "the editor, and the server actions behind it",
  },
  {
    subpath: "/store/json",
    needs: "node",
    purpose:
      "One folder per project: the document stays a plain NCP file, so exporting a project is copying it.",
    usedBy: "the fallback store, and the export path",
  },
  {
    subpath: "/store/neon",
    needs: "node, @neondatabase/serverless",
    purpose:
      "One row per project in Postgres, with the version guard written into the statement so two writers cannot both win.",
    usedBy: "the live store",
  },
  {
    subpath: "/agents",
    needs: "nothing",
    purpose:
      "Reading positions, the lattice context, and the [[Beat:id|label]] link protocol — behind a one-method model interface, so the package depends on no vendor SDK.",
    usedBy: "the reading-positions panel and /api/ncp/agent",
  },
  {
    subpath: "/terminology",
    needs: "nothing",
    purpose: "The canonical NCP vocabulary as data: 255 terms across five sections, plus 30 legacy labels.",
    usedBy: "the terminology page and the studio's terminology tab",
  },
  {
    subpath: "/fixtures",
    needs: "node",
    purpose: "The bundled stories, read from disk. Its catalog half carries no filesystem, so a bundler can read the list.",
    usedBy: "seeding a store that has nothing in it yet",
  },
  {
    subpath: "/fixtures/catalog",
    needs: "nothing",
    purpose:
      "What ships, as data: the nine stories, which family each belongs to, and the guest reading positions a story brings. No filesystem and no asset URL, so a bundler can read the list without trying to resolve a directory that does not exist inside a bundle.",
    usedBy: "the surface's own loader, which reads the files by path",
  },
]

export interface Dialect {
  id: string
  shape: string
  example: string
}

/** Three NCP dialects are in circulation, and none of them is a defect. */
export const DIALECTS: Dialect[] = [
  {
    id: "canonical",
    shape: "{ schema_version, story { narratives[…] } }, snake_case values",
    example: "the protocol's minimal example, and every story this studio writes",
  },
  {
    id: "subtxt-export",
    shape:
      "narratives beside story, perspectives keyed by point of view, context strings, Dramatica display labels, placeholder ids",
    example: "The Shawshank Redemption, Anora",
  },
  {
    id: "miadi-design",
    shape: "NCP container names with a design vocabulary — label, description, event, structural_function",
    example: "the source document of The Catalyst of Change",
  },
]

export interface Capability {
  title: string
  detail: string
  href?: string
}

export const CAPABILITIES: Capability[] = [
  {
    title: "Read a story as a lattice",
    detail:
      "Overview, storypoints, perspectives, players, dynamics and beats, each as its own view. Beat storytelling reads without opening an editor, and the tone triad is named beside its colour.",
    href: "/ncp",
  },
  {
    title: "See the shape of it",
    detail:
      "Every beat is a numbered mark with three tone rings — abstraction at the centre, spatial in the middle, temporal outside — its card above the line and the tone axes named below. The line is walkable: drag the empty space, or use the arrow keys, Home and End. Compact carries each beat's function, summary and three tone letters, so ninety beats stay readable at a glance.",
  },
  {
    title: "Read it on a phone",
    detail:
      "A bottom bar, a scrubber with one tick per beat coloured by its abstraction tone, and a line that snaps one beat to the centre as it is swiped. Only the beats around the view are drawn, so a ninety-beat story does not exhaust a phone's memory, and a vertical swipe still scrolls the page.",
  },
  {
    title: "Write and rewrite",
    detail:
      "Edit any element, add, remove and move beats inside their own series, set or clear a tone. Saving is conditional on the version you read, so a second writer cannot be overwritten silently.",
  },
  {
    title: "Validate against the protocol",
    detail:
      "Every check reports a path, a code and a claim rather than a score, grouped as three things: what to fix, what the story extends (declared, not drift), and what is worth knowing — each counted once with its places behind a disclosure. A story that arrived invalid stays editable; a save is refused only for errors the edit introduces.",
  },
  {
    title: "Bring a story in from anywhere",
    detail:
      "Paste a document in any of the three dialects. Every adaptation the reader makes is recorded on the project, so nothing changes silently.",
  },
  {
    title: "Ask the story",
    detail:
      "Reading positions answer about the lattice they were given, and their answers link to the elements they name. A story that carries voices of its own brings them into the conversation.",
  },
  {
    title: "Look a term up",
    detail: "The protocol's own vocabulary, by section or by search, with the legacy labels and what they became.",
    href: "/ncp/terminology",
  },
]

export interface Persona {
  glyph: string
  name: string
  reads: string
  guestOf?: string
}

export const PERSONA_CARDS: Persona[] = [
  { glyph: "🧠", name: "Mia", reads: "structure — what is true of the lattice before anything is proposed" },
  { glyph: "🌸", name: "Miette", reads: "meaning — what a beat does for the person reading it" },
  { glyph: "🎨", name: "Ava8", reads: "tone and musical shape — tempo, register, motif, silence" },
  {
    glyph: "🌊",
    name: "Tushell",
    reads: "the discipline of holding several currents at once",
    guestOf: "Tushell and the Orchestra of Agents",
  },
  {
    glyph: "🦉",
    name: "Wise Owl",
    reads: "the tension between action and attention",
    guestOf: "Tushell and the Orchestra of Agents",
  },
  {
    glyph: "🌀",
    name: "Miawapaskone",
    reads: "relationship across generations, action as humble medicine",
    guestOf: "The Keeper Chronicles",
  },
  {
    glyph: "🪶",
    name: "Grandmother Yazhi",
    reads: "that every technology carries a spirit, and the spiral over the destination",
    guestOf: "The Keeper Chronicles",
  },
]

export interface Phase {
  id: string
  title: string
  state: "built" | "next" | "later"
  detail: string
  steps: string[]
}

export const PHASES: Phase[] = [
  {
    id: "Phase 1",
    title: "Vocabulary and data",
    state: "built",
    detail:
      "One NCP type surface anyone can produce compatible data against, and a viewer reading real stories.",
    steps: [
      "Types, validator, dialect reader, completeness",
      "The lattice as a reusable component, not a copy",
      "The teaching stories and the protocol's vocabulary as data",
    ],
  },
  {
    id: "Phase 2",
    title: "Editing and story projects",
    state: "built",
    detail: "Projects that persist, edits that cannot silently overwrite each other, and a conversation about them.",
    steps: [
      "Full editing over JSON files or Postgres",
      "The link protocol and provider-neutral reading positions",
      "Import from any dialect, export as a plain NCP document",
    ],
  },
  {
    id: "Phase 3",
    title: "Relational and symphonic readings",
    state: "next",
    detail:
      "Two readings the studio does not yet hold: a story as music, and a story as a woven belt. Specifications first — the shape is decided before anything is built.",
    steps: [
      "Ava8 × NCP: relate a story's moments to musical structure, then symphonic capability inside a story",
      "Wampum: the belt bridge specs already exist; the first artifact is The Catalyst of Change rendered as a belt, to look at and reflect on",
      "Governance: one specification folder per layer — transmission conditions, relational provenance, linguistic frame, performativity, semantic access — implemented only where a phase proves the need",
    ],
  },
  {
    id: "Phase 4",
    title: "The narrative workflow runtime",
    state: "later",
    detail:
      "Generation as a state machine rather than a prompt: goals, several candidate trajectories scored before one is written, versioned state, and a termination decision a human can be part of.",
    steps: [
      "Long-term and short-term narrative goals",
      "Candidate trajectories, scored and kept — including the rejected ones",
      "Versioned story, world and continuity state with rollback",
      "Bounded, inspectable termination",
    ],
  },
  {
    id: "Phase 5",
    title: "The three perspectives",
    state: "later",
    detail:
      "Engineer, Ceremony and Story as named validators that return evidence — deliberately last, so the vocabulary settles before a second one is layered on it.",
    steps: [
      "Engineer: schema, referential integrity, version ancestry",
      "Ceremony: genealogy, consent and authority boundaries, whether a pause is required",
      "Story: throughline completeness, beat progression, tension, ending readiness",
    ],
  },
]

export const ISSUE_REFS = {
  studio: "jgwill/Miadi#361",
  wampumFoundations: "jgwill/Miadi#437",
  wampumBridge: "jgwill/Miadi#438",
  wampumPackage: "jgwill/Miadi#439",
}
