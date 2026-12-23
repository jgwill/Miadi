/**
 * Ground for /docs/chronicle-address.
 *
 * Every row here is transcribed from the code that owns it — the resolver
 * (`packages/inquiry-weave/src/chronicle-{dsl,terminal}.ts`), its README, the
 * HTTP routes (`app/api/chronicle/{resolve,open}/route.ts`) and the
 * miadi-terminal apt package (jgwill/miadi-orchestration-kit). Nothing
 * is read at runtime: a docs page that fetched its own facts would go quiet
 * when the wheel is down, which is exactly when a reader needs them.
 *
 * When the resolver changes, re-transcribe and re-stamp TRANSCRIBED_ON.
 */

export const TRANSCRIBED_ON = "2026-08-16"

export const STATUS: { label: string; value: string }[] = [
  { label: "Scheme", value: "miadi-chronicle:" },
  { label: "Resolver", value: "@miadi/inquiry-weave 0.8.0 (npm)" },
  { label: "Spec", value: "miadi-chronicle-dsl SPEC v1.1 · SPEC-TERMINAL v1.2" },
  { label: "Tests", value: "133 in the package" },
]

export interface Form {
  form: string
  verdict: string
  note: string
}

export const FORMS: Form[] = [
  {
    form: "miadi-chronicle:092/126?view=wheel#scene=river",
    verdict: "canonical",
    note: "Rootless. This is what every producer emits.",
  },
  {
    form: "miadi-chronicle://092/126",
    verdict: "accepted forever",
    note: "Normalized away on parse. `//` is RFC 3986 §3.2's authority marker, so a conformant parser reads the first segment as a host — new URL(\"miadi-chronicle://126\") yields host \"126\" and an EMPTY path.",
  },
  {
    form: "miadi-chronicle:311/",
    verdict: "tolerated",
    note: "A trailing slash is an empty final segment in RFC 3986, and people type it by reflex. Refusing it degraded the reference in an article to raw braces with nothing explaining why — earned 2026-08-15 on episode 103.",
  },
]

export interface Door {
  label: string
  is: string
}

/** The bracket labels a human-readable run prints, in the order it prints them. */
export const DOORS: Door[] = [
  { label: "room·local", is: "The episode room on this host — $MIADI_WEB_URL, default http://127.0.0.1:3335." },
  { label: "room·tailnet", is: "The same room over the tailnet — $MIADI_URL_BASE_INTERNAL. Absent when unset; never probed." },
  { label: "room·public", is: "The public front — $MIADI_URL_BASE. The only door that survives being pasted somewhere else." },
  { label: "wheel·node", is: "GET /api/nodes/chronicle:<folder> — the one answer that discriminates." },
  { label: "wheel·graph / wheel·relations", is: "The wheel's own pages. Client-routed: a 200 from either says nothing about existence." },
  { label: "wheel·captures / ·inquiry / ·plans", is: "The wheel API for an artifact kind it serves, keyed by episode_path." },
  { label: "file·<artifact>", is: "The bytes on this disk — the vessel's own file, when the reference names one." },
]

export interface ArtifactSegment {
  segment: string
  kind: string
  servedBy: string
  note: string
}

export const ARTIFACT_SEGMENTS: ArtifactSegment[] = [
  {
    segment: "chapter-03",
    kind: "chapter",
    servedBy: "the vessel",
    note: "A chapter, an interlude or a part, by its number, or by its whole stem when two carry it. The room opens on it, and #<heading> opens it on a passage (2026-12-23, SPEC §15).",
  },
  {
    segment: "3",
    kind: "chapter",
    servedBy: "the vessel",
    note: "A chapter by its number alone, one or two digits: 596/3 is 596/chapter-03. Three digits are an episode reached through another, 092/126 (2026-12-23, SPEC §15).",
  },
  {
    segment: "services-inventory",
    kind: "inventory",
    servedBy: "the vessel",
    note: "services-inventory.json — an episode's running world.",
  },
  {
    segment: "state-machine",
    kind: "state-machine",
    servedBy: "the vessel",
    note: "The diagrams/ convention smcraft's rispec 78 calls proven, falling back to smdf_files in services-inventory.json.",
  },
  {
    segment: "captures",
    kind: "captures",
    servedBy: "the medicine wheel",
    note: "GET /api/captures?episode_path=<folder>",
  },
  {
    segment: "recordings",
    kind: "captures",
    servedBy: "the medicine wheel",
    note: "Deprecated alias on the wheel — same records, older name.",
  },
  {
    segment: "inquiry",
    kind: "inquiry",
    servedBy: "the medicine wheel",
    note: "GET /api/inquiry-weaves?episode_path=<folder>",
  },
  {
    segment: "plans",
    kind: "plans",
    servedBy: "the medicine wheel",
    note: "GET /api/plan-perspectives?episode_path=<folder>",
  },
]

export interface Flag {
  flag: string
  does: string
}

export const FLAGS: Flag[] = [
  {
    flag: "--json",
    does: "The full result: canonical, resolution, artifact, destinations[], open, shareable, path, modality.",
  },
  { flag: "--base local|internal|public", does: "Lead with one door. Reorders; never removes one." },
  { flag: "--local", does: "Lead with the file on this disk." },
  { flag: "--verify", does: "Ask the wheel whether the episode is really on it." },
  { flag: "--raw", does: "No escape sequences — clean capture for scripts and CI." },
]

export interface FragmentRule {
  keys: string
  verdict: string
  why: string
}

export const FRAGMENTS: FragmentRule[] = [
  {
    keys: "#state= · #event=",
    verdict: "spellable",
    why: "State names are unique tree-wide (SMDF's V002), so they survive structural motion — a sibling insert cannot retarget them.",
  },
  {
    keys: "#transition= · #parameter= · #action= · #source=",
    verdict: "not spellable",
    why: "Addressed positionally. A sibling insert silently retargets the reference, and silence is the defect.",
  },
]

export interface InstalledFile {
  path: string
  is: string
}

export const TERMINAL_FILES: InstalledFile[] = [
  {
    path: "/usr/bin/miadi-chronicle-open",
    is: "Turns a reference into <front>/api/chronicle/open?uri=… — the server resolves it, the client never does.",
  },
  {
    path: "/usr/share/applications/miadi-chronicle-open.desktop",
    is: "desktop: the miadi-chronicle: scheme handler, reached by OSC 8 links in any terminal and by links in a page.",
  },
  {
    path: "/usr/share/miadi-terminal/terminator/miadi_chronicle_url_handler.py",
    is: "terminator: the URL handler, linked into Terminator's plugin directory. Enabling adds it to enabled_plugins, after a backup.",
  },
  {
    path: "/usr/share/miadi-terminal/tmux/miadi-chronicle.conf",
    is: "tmux: a click (a tap, on Termux) on a reference opens it. Enabling adds one source-file line to your tmux config.",
  },
]

export interface Consumer {
  who: string
  reaches: string
  through: string
}

/** One resolver, three consumers — the reason the parser moved into the package. */
export const CONSUMERS: Consumer[] = [
  {
    who: "The terminal",
    reaches: "inquiry-weave resolve <uri>",
    through: "packages/inquiry-weave/src/chronicle-terminal.ts",
  },
  {
    who: "The HTTP route",
    reaches: "GET /api/chronicle/resolve?uri=<url-encoded>",
    through: "app/api/chronicle/resolve/route.ts",
  },
  {
    who: "The articles surface",
    reaches: "{{ miadi-chronicle:311/state-machine }} in prose",
    through: "app/articles/components/Chronicle{Ref,Diagram,Inventory}.tsx",
  },
]

export const CHRONICLE_ADDRESS_ISSUE_REFS: [string, string][] = [
  ["jgwill/Miadi#595", "the terminal surface"],
  ["jgwill/Miadi#620", "the environment drop-in"],
  ["jgwill/Miadi#593", "artifact references"],
  ["jgwill/Miadi#521", "the articles surface"],
]
