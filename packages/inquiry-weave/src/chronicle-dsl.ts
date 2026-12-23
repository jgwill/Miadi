/**
 * miadi-chronicle URI parsing, artifact registry, and episode resolution.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md (v1.1) and SPEC-TERMINAL.md
 * (v1.2). Grounded in foundations/resource-addressing-and-terminal-hypermedia/.
 *
 * This is the app's three pure modules (`app/chronicle/lib/{dsl,resolveRef,
 * inventoryRef}.ts`) brought into a package that already ships built ESM, so
 * one resolver can answer the browser, the HTTP route, and a terminal. It
 * stays pure — no fs, no fetch, no React. The catalog arrives as an argument.
 *
 * Two changes v1.1 does not have, both from the foundations packet:
 *
 *  1. ROOTLESS FORM. `//` is RFC 3986 §3.2's authority marker, so every
 *     conformant parser reads the first path segment as a host:
 *       new URL("miadi-chronicle://126")  → host "126", pathname ""
 *     The most common reference has an EMPTY PATH, stock parsers disagree
 *     with this file, and SPEC §8's reserved `//root@…/` growth slot is
 *     unreachable because episode data already occupies it. Every non-HTTP
 *     scheme that survived — did:, urn:, ark:, swh:, tag:, info: — is
 *     rootless. So: `miadi-chronicle:092/126` is canonical, `//` is accepted
 *     forever on input and normalized away on output.
 *
 *  2. ARTIFACT REGISTRY. v1.1's "registry" was one const string compared by
 *     `===` in three places. It is a map now, with `state-machine` as the
 *     second entry.
 */

export const MIADI_CHRONICLE_SCHEME = "miadi-chronicle:"

/** Rendering options folded into the URI query under the reserved prefix. */
export const OPTION_PREFIX = "mc."

// Numbered groups: [1]=path [2]=query [3]=fragment.
//
// `(?:\/\/)?` is the leniency rule: producers SHOULD emit rootless, parsers
// MUST accept both. The scheme is case-insensitive per RFC 3986; the path is
// not.
//
// The trailing `\/?` tolerates and normalizes away a trailing slash — RFC 3986
// reads it as an empty final segment and people type it by reflex; refusing it
// degraded the reference to raw `{{ }}` braces with nothing explaining why
// (earned 2026-08-15, episode 103 on the film-media article).
//
// The query and fragment refuse control characters (C0, DEL, C1): a reference
// is printed into terminals, and an escape byte carried through a fragment
// planted its own hyperlink in a door (jgwill/Miadi#706 security review, F3).
const URI_RE =
  /^miadi-chronicle:(?:\/\/)?([A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)\/?(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

/**
 * Reserved artifact segments — the registry SPEC §7.1 named itself after.
 * Each key is a name no episode folder can carry (folder names are
 * date-prefixed); each value is the artifact kind the resolver dispatches on.
 */
export const ARTIFACT_SEGMENTS = {
  "services-inventory": "inventory",
  "state-machine": "state-machine",
  // Wheel-backed kinds. These live in the medicine wheel's store rather than
  // in the vessel, and every one of them is keyed by `episode_path` — the full
  // folder name. Measured 2026-08-16: `?episode_number=320` returns 0 records
  // for an episode whose `?episode_path=<folder>` returns 1, because the
  // records carry no `episode_number` field and the filter compares strictly.
  // The number is a nickname; the folder name is the key.
  captures: "captures",
  recordings: "captures", // deprecated alias on the wheel; same records
  inquiry: "inquiry",
  plans: "plans",
  // What the wheel holds for the episode (SPEC §9.3, jgwill/Miadi#680): the
  // ceremonies bound to it and the circles gathered for it. No numbered form
  // (`349/ceremony/2`): the order changes whenever a ceremony is added.
  ceremonies: "ceremonies",
  circles: "circles",
  // The foundation packets an episode holds (SPEC §10, jgwill/Miadi#713):
  // `550/foundations` is the list; `550/foundations/<topic>` names the small
  // packet the episode wrote itself under `foundations/<topic>/`. A packet
  // shared by many episodes has its own scheme, `miadi-foundation:<slug>`.
  foundations: "foundations",
  // The prototypes an episode holds (SPEC §11): `120/prototypes` is the list
  // under `prototypes:` in episode.yaml, `120/prototypes/<id>` names one.
  // `chronicle_episode_prototype` wrote them since 0.16, and until this entry
  // no reference could name what it wrote (2026-10-15, Episode 120's two
  // Author's Desk prototypes, found only by reading the yaml by hand).
  prototypes: "prototypes",
  // What an episode did with what repositories provide (SPEC §13): `568/capabilities`
  // is the list under `capabilities:` in episode.yaml. One capability has its
  // own scheme, `miadi-capability:<owner>/<repo>/<kind>/<name>`.
  capabilities: "capabilities",
  // An episode's compaction checkpoints (SPEC §12): `557/compaction` is the
  // folder, `557/compaction/<checkpoint>` one checkpoint, and
  // `557/compaction/<checkpoint>/<layer>` one of its files. The Author's Desk
  // cites a layer this way, and until this entry nothing opened it.
  compaction: "compaction",
} as const

/** The reserved segment that, second to last, names one of an episode's own packets. */
export const EPISODE_FOUNDATION_SEGMENT = "foundations"

/** The reserved segment that, second to last, names one prototype an episode holds. */
export const EPISODE_PROTOTYPE_SEGMENT = "prototypes"

/** The reserved segment that, second or third to last, names a compaction checkpoint or one of its layers. */
export const EPISODE_COMPACTION_SEGMENT = "compaction"

/**
 * The chapter, interlude or part an address names inside its episode (SPEC §15,
 * jgwill/Miadi#1347): `596/chapter-03`, or the whole stem,
 * `587/chapter-08-simple-take-iris`. The grammar is the one an episode's files
 * carry (`@miadi/episodic-memory-schema`, `segment-grammar`). It is not an
 * artifact: the room opens on it, and no wheel node stands for it. A name with
 * a dot is a file (`596/chapter-03-asgo-script.md`), never a segment.
 */
const EPISODE_SEGMENT = /^(?:chapter|interlude|part)-\d{1,4}(?:-[A-Za-z0-9_~-]+)?$/i

/**
 * A chapter by its number alone, `598/2` (SPEC §15.1). One or two digits, after a
 * number or a folder name that names an episode. Three digits stay an episode:
 * `092/126` is Episode 126 reached through 92 (§1), as published pages write it.
 */
const CHAPTER_NUMBER = /^\d{1,2}$/

/** `57/captures/2`: a path that ends in a chapter's number and names no chapter. It never opens Episode 2. */
export function endsInALostNumber(segments: readonly string[]): boolean {
  return segments.length > 1 && CHAPTER_NUMBER.test(segments[segments.length - 1]!)
}

const NAMES_AN_EPISODE = /^(?:\d{1,4}|\d{4}-\d{2}-\d{2}-.+)$/

/** The room's query parameter that opens it on a chapter, an interlude or a part. */
export const EPISODE_SEGMENT_PARAM = "segment"

export type ArtifactKind = (typeof ARTIFACT_SEGMENTS)[keyof typeof ARTIFACT_SEGMENTS]

/** `mc.show=` values that name an artifact without using a path segment. */
const SHOW_TO_KIND: Record<string, ArtifactKind> = {
  inventory: "inventory",
  "state-machine": "state-machine",
  diagram: "state-machine",
  captures: "captures",
  recordings: "captures",
  inquiry: "inquiry",
  plans: "plans",
}

/** Kinds served by the medicine wheel rather than by the vessel on disk. */
export const WHEEL_ARTIFACT_KINDS = ["captures", "inquiry", "plans", "ceremonies", "circles"] as const

/** The wheel node id for an episode. The observed format, not the expected one:
 *  `chronicle:2026-08-05-episode-311-coute-…-factory`. */
export function wheelNodeId(episodeFolder: string): string {
  return `chronicle:${episodeFolder}`
}

export interface ParsedChronicleUri {
  /** The full original URI, exactly as given. */
  uri: string
  /** Canonical rootless form with `mc.*` options and fragment preserved. */
  canonical: string
  /** Raw slash-joined path as written, e.g. "092/126" or "311/state-machine". */
  episodePath: string
  /** Path split into segments, artifact segment included when present. */
  segments: string[]
  /** Segments that address an EPISODE — the artifact segment stripped. */
  episodeSegments: string[]
  /** Which artifact this reference names, or null for a plain episode ref. */
  artifact: ArtifactKind | null
  /** The one artifact of its kind the reference names: `550/foundations/<topic>` → "<topic>". */
  artifactName?: string
  /** The chapter, interlude or part named inside the episode: `596/chapter-03` and `596/3` → "chapter-03". */
  episodeSegment?: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, highlight, as, …). */
  options: Record<string, string>
  /** In-episode navigation hint, e.g. "scene=river" or "state=Gathering". */
  fragment?: string
}

export function isMiadiChronicleUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-chronicle:/i.test(href)
}

/** decodeURIComponent that shrugs at malformed escapes ("%zz", trailing "%")
 *  instead of throwing — the parse contract is "never throws". */
function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * The artifact this reference names, by either trigger, or null.
 *
 * Two triggers, deterministic and independent: a reserved segment in the LAST
 * position, or `mc.show=`. The segment wins when both are present and disagree
 * — it is the more explicit of the two.
 *
 * A lone `miadi-chronicle:state-machine` is NOT an artifact reference: with no
 * episode before it there is nothing to resolve the artifact against, so it
 * stays an ordinary (almost certainly unresolved) episode reference rather
 * than becoming a reference to no machine in particular.
 */
function artifactOf(segments: string[], options: Record<string, string>): ArtifactKind | null {
  if (namedFoundation(segments)) return "foundations"
  if (namedPrototype(segments)) return "prototypes"
  if (namedCompaction(segments)) return "compaction"
  const last = segments[segments.length - 1]
  if (segments.length > 1 && last !== undefined && reservedLast(segments)) {
    return ARTIFACT_SEGMENTS[last as keyof typeof ARTIFACT_SEGMENTS]
  }
  const show = options.show
  return (show !== undefined && Object.hasOwn(SHOW_TO_KIND, show) && SHOW_TO_KIND[show]) || null
}

/**
 * The last segment is a reserved artifact word — an own property of the
 * registry (`constructor` is not one, jgwill/Miadi#713 review F14) — and not
 * the name of a diagram: in `311/diagrams/foundations` the word names a file
 * (SPEC §7.2b), not the episode's foundations.
 */
function reservedLast(segments: string[]): boolean {
  const last = segments[segments.length - 1]
  return last !== undefined && Object.hasOwn(ARTIFACT_SEGMENTS, last) && segments[segments.length - 2] !== "diagrams"
}

/** `<episode…>/foundations/<topic>`: the topic, or undefined. Checked before the
 *  last-segment rule, so a topic that happens to spell a reserved word
 *  (`550/foundations/plans`) still names a packet. */
function namedFoundation(segments: string[]): string | undefined {
  const topic = segments[segments.length - 1]
  // A topic is a directory name: `..` or a dotfile names no packet.
  return segments.length >= 3 &&
    segments[segments.length - 2] === EPISODE_FOUNDATION_SEGMENT &&
    topic !== undefined &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(topic) &&
    !topic.includes("..")
    ? topic
    : undefined
}

/** `<episode…>/prototypes/<id>`: the prototype id, or undefined. Ids are the
 *  slugs `chronicle_episode_prototype` writes (`miadi-factory-author-s-desk-pto2-261012`). */
function namedPrototype(segments: string[]): string | undefined {
  const id = segments[segments.length - 1]
  return segments.length >= 3 &&
    segments[segments.length - 2] === EPISODE_PROTOTYPE_SEGMENT &&
    id !== undefined &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id) &&
    !id.includes("..")
    ? id
    : undefined
}

/** `<episode…>/compaction/<checkpoint>[/<layer>]`: `<checkpoint>` or
 *  `<checkpoint>/<layer>`, or undefined. A checkpoint is a folder name, a layer
 *  a file name in it (`human-abstract.md`); neither may be `..` or start with `.`. */
function namedCompaction(segments: string[]): string | undefined {
  const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
  const ok = (s: string | undefined) => s !== undefined && NAME.test(s) && !s.includes("..")
  const n = segments.length
  if (n >= 3 && segments[n - 2] === EPISODE_COMPACTION_SEGMENT && ok(segments[n - 1])) return segments[n - 1]
  if (n >= 4 && segments[n - 3] === EPISODE_COMPACTION_SEGMENT && ok(segments[n - 2]) && ok(segments[n - 1])) {
    return `${segments[n - 2]}/${segments[n - 1]}`
  }
  return undefined
}

/** `<episode…>/chapter-NN[-slug]` or `<episode…>/<N>`: the segment, or undefined. A named packet, prototype, layer or diagram comes first. */
function namedEpisodeSegment(segments: string[]): string | undefined {
  const last = segments[segments.length - 1]
  const before = segments[segments.length - 2]
  if (last === undefined || before === undefined) return undefined
  if (CHAPTER_NUMBER.test(last) && NAMES_AN_EPISODE.test(before)) return `chapter-${last.padStart(2, "0")}`
  if (!EPISODE_SEGMENT.test(last)) return undefined
  if (namedFoundation(segments) || namedPrototype(segments) || namedCompaction(segments)) return undefined
  return before === "diagrams" ? undefined : last
}

/** Strip a trailing reserved segment; what remains addresses an episode. */
function episodeSegmentsOf(segments: string[]): string[] {
  if (namedEpisodeSegment(segments)) return segments.slice(0, -1)
  const compaction = namedCompaction(segments)
  if (compaction) return segments.slice(0, -(compaction.split("/").length + 1))
  if (namedFoundation(segments)) return segments.slice(0, -2)
  if (namedPrototype(segments)) return segments.slice(0, -2)
  if (segments.length > 1 && reservedLast(segments)) return segments.slice(0, -1)
  return segments
}

function buildCanonical(
  episodePath: string,
  query: Record<string, string>,
  options: Record<string, string>,
  fragment?: string,
): string {
  const params: string[] = []
  for (const [k, v] of Object.entries(query)) {
    params.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
  }
  for (const [k, v] of Object.entries(options)) {
    params.push(`${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
  }
  const queryPart = params.length > 0 ? `?${params.join("&")}` : ""
  const fragmentPart = fragment ? `#${fragment}` : ""
  return `${MIADI_CHRONICLE_SCHEME}${episodePath}${queryPart}${fragmentPart}`
}

/** Parse one URI. Returns null on anything malformed — never throws. */
export function parseMiadiChronicleUri(uri: string): ParsedChronicleUri | null {
  const m = URI_RE.exec(uri.trim())
  if (!m || !m[1]) return null

  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  const rawQuery = m[2]
  if (rawQuery) {
    for (const pair of rawQuery.split("&")) {
      if (!pair) continue
      const eq = pair.indexOf("=")
      const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
      const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
      if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
      else query[key] = value
    }
  }

  const segments = m[1].split("/")
  const fragment = m[3] || undefined
  const episodeSegment = namedEpisodeSegment(segments)
  // `598/2` and `598/chapter-02` are one address: the canonical form says what the number counts.
  const canonicalPath = episodeSegment ? [...segments.slice(0, -1), episodeSegment].join("/") : m[1]
  return {
    uri: uri.trim(),
    canonical: buildCanonical(canonicalPath, query, options, fragment),
    episodePath: m[1],
    segments,
    episodeSegments: episodeSegmentsOf(segments),
    artifact: artifactOf(segments, options),
    ...(namedFoundation(segments) ? { artifactName: namedFoundation(segments) } : {}),
    ...(namedPrototype(segments) ? { artifactName: namedPrototype(segments) } : {}),
    ...(namedCompaction(segments) ? { artifactName: namedCompaction(segments) } : {}),
    ...(episodeSegment ? { episodeSegment } : {}),
    query,
    options,
    fragment,
  }
}

/**
 * Qt reads the authority of `miadi-chronicle://560` as an IPv4 address before
 * any handler sees it, so Konsole, and any KDE application that opens a link
 * through QUrl, hands on `miadi-chronicle://0.0.2.48`. Qt 5.15 reads a
 * zero-padded number as octal: `miadi-chronicle://064` arrives as `0.0.0.52`,
 * the same address `miadi-chronicle://52` becomes (jgwill/Miadi#595).
 *
 * Returns the addresses such a URI can have been written as: the decimal
 * reading first, then the zero-padded octal reading when the number is one a
 * three-digit episode number can spell (`010` to `077`). Path, query and
 * fragment are kept. Null when the URI is not in that rewritten form.
 */
export function chronicleUrisBeforeQtRewrite(uri: string): string[] | null {
  const trimmed = uri.trim()
  const m = /^miadi-chronicle:\/\/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?=[/?#]|$)/i.exec(trimmed)
  if (!m) return null
  const octets = m.slice(1, 5).map(Number)
  if (octets.some((octet) => octet > 255)) return null
  const value = octets.reduce((sum, octet) => sum * 256 + octet, 0)
  const rest = trimmed.slice(m[0].length)
  const readings = [String(value)]
  if (value >= 0o10 && value <= 0o77) readings.push(`0${value.toString(8)}`)
  return readings.map((episode) => `${MIADI_CHRONICLE_SCHEME}//${episode}${rest}`)
}

// ---------------------------------------------------------------------------
// Fragment durability (SPEC-TERMINAL §4.3)
// ---------------------------------------------------------------------------

/**
 * Keys a `state-machine` fragment may use.
 *
 * `state` and `event` are name-keyed: SMDF's validation rule V002 forces
 * tree-wide unique state names, and events are keyed by id, so both survive
 * structural motion. Transitions, parameters, actions and event sources are
 * addressed POSITIONALLY (`{state, index}`) — an index shifts the moment a
 * sibling is inserted, and the reference then resolves to the wrong thing
 * without raising anything. Content drift outruns link rot roughly 3:1
 * (Jones et al. 2016, doi:10.1371/journal.pone.0167475) and the silent
 * variant is the damaging one, so a form that cannot be durable is not
 * spellable here.
 *
 * The narrow claim, precisely: a BARE `{state, index}` pair carries no content
 * by which a shifted reference could be re-matched or a mis-resolution
 * detected. Positional addressing can be hardened (Phelps & Wilensky carry
 * node tags alongside the index and resolve by approximate match) — but
 * hardening it here would amount to describing the transition, at which point
 * the index is doing no work. The sanctioned way to address one is therefore
 * by description, from V002-unique names, which inherits their durability:
 *   #transition=(from:<State>,on:<Event>,to:<State>)
 * That form EXTENDS this rule rather than breaching it. It is not implemented.
 *
 * Conditional by design: transitions are positional IN SMDF TODAY. OMG XMI
 * gives every model element an `xmi:id`; if SMDF ever mints author-assigned
 * transition ids under the same uniqueness constraint, `#transition=` becomes
 * durable and this rule's own principle would then REQUIRE permitting it.
 */
export const DURABLE_FRAGMENT_KEYS = ["state", "event"] as const

/** Positional keys, refused with a reason rather than silently ignored. */
export const POSITIONAL_FRAGMENT_KEYS = [
  "transition",
  "parameter",
  "action",
  "source",
] as const

export interface FragmentVerdict {
  key: string
  value: string
  durable: boolean
  reason?: string
}

/**
 * Judge a `key=value` fragment against the durability rule. An unknown key is
 * neither endorsed nor refused — it is passed through, per SPEC §1's rule that
 * unknown parameters are preserved and never fatal.
 */
export function judgeFragment(fragment: string | undefined): FragmentVerdict | null {
  if (!fragment) return null
  const eq = fragment.indexOf("=")
  if (eq === -1) return { key: fragment, value: "", durable: true }
  const key = fragment.slice(0, eq)
  const value = fragment.slice(eq + 1)
  if ((DURABLE_FRAGMENT_KEYS as readonly string[]).includes(key)) {
    return { key, value, durable: true }
  }
  if ((POSITIONAL_FRAGMENT_KEYS as readonly string[]).includes(key)) {
    return {
      key,
      value,
      durable: false,
      reason:
        `'${key}' is addressed positionally in SMDF, so this reference would ` +
        `resolve to a different element after any sibling insert — silently. ` +
        `Name a state or an event instead.`,
    }
  }
  return { key, value, durable: true }
}

/**
 * Rename is the hole V002 does not cover.
 *
 * V002 gives tree-wide unique state names AT A POINT IN TIME. It says nothing
 * about immutability: under rename, `#state=Foo` fails exactly as a positional
 * reference fails under insertion, and the worse variant — a name reused for a
 * different state — resolves successfully to the wrong element.
 *
 * The policy this package implements is the middle of the three the packet
 * lists: an alias table. A machine MAY carry `former-names`, and a reference
 * to a former name resolves WITH A DEPRECATION SIGNAL rather than failing.
 * That is XPointer's ordered-fallback pattern applied locally, and Memento's
 * idea (reach a prior state) without an archive. Until SMDF carries
 * `former-names`, the honest status is: name-keyed fragments are durable
 * against structural motion and fragile against rename, and this is stated
 * rather than implied.
 */
export const RENAME_POLICY = "alias-table-pending" as const

// ---------------------------------------------------------------------------
// Episode resolution (SPEC §1)
// ---------------------------------------------------------------------------

export type MatchedBy = "folder-name" | "number" | "slug" | "date"

/** The seven fields resolution actually reads. Structurally satisfied by
 *  `EpisodeManifestEntry` from the catalog, and by the app's richer view. */
export interface ResolvableEpisode {
  name: string
  number?: number
  slug?: string
  date?: string
  title?: string
  direction?: string
  theme?: string
}

export interface ResolvedEpisodeRef {
  segment: string
  resolved: boolean
  matchedBy?: MatchedBy
  name?: string
  number?: number
  title?: string
  date?: string
  direction?: string
  theme?: string
  /** App route to the episode room, fragment already attached for targets. */
  route?: string
  /**
   * Folder names of OTHER episodes the segment also matched. The catalog
   * really does hold duplicate numbers; resolution stays deterministic and
   * the ambiguity is surfaced instead of hidden.
   *
   * Note what this does NOT yet solve: the tie-break is lexicographically
   * first, so backfilling a newly-discovered OLDER episode with a duplicate
   * number silently retargets every existing reference. Non-reassignment is a
   * primary dimension of identifier validity (Kunze et al. 2017); ARK and DOI
   * forbid reassignment outright. Deterministic-at-an-instant is not
   * stable-over-time, and `alternates` reports the ambiguity without fixing it.
   */
  alternates?: string[]
}

export interface ChronicleResolution {
  resolved: boolean
  matchedBy?: MatchedBy
  target: ResolvedEpisodeRef
  waypoints: ResolvedEpisodeRef[]
}

/** Folder-name tail after date and episode-number prefixes: the true slug. */
function folderSlug(name: string): string {
  return name.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/^episode-\d+-*/, "")
}

interface SegmentMatch {
  entry: ResolvableEpisode
  matchedBy: MatchedBy
  alternates?: string[]
}

/** Deterministic pick over possibly-multiple matches: lexicographically first
 *  folder name (= earliest date), remaining matches surfaced as alternates. */
function pick(matches: ResolvableEpisode[], matchedBy: MatchedBy): SegmentMatch | null {
  if (matches.length === 0) return null
  const sorted = [...matches].sort((a, b) => a.name.localeCompare(b.name))
  return {
    entry: sorted[0],
    matchedBy,
    alternates: sorted.length > 1 ? sorted.slice(1).map((e) => e.name) : undefined,
  }
}

function matchSegment(segment: string, entries: ResolvableEpisode[]): SegmentMatch | null {
  const exact = entries.find((e) => e.name === segment)
  if (exact) return { entry: exact, matchedBy: "folder-name" }

  if (/^\d+$/.test(segment)) {
    const num = parseInt(segment, 10)
    const byNumber = pick(
      entries.filter((e) => e.number === num),
      "number",
    )
    if (byNumber) return byNumber
  }

  const bySlug = pick(
    entries.filter((e) => e.slug === segment || folderSlug(e.name) === segment),
    "slug",
  )
  if (bySlug) return bySlug

  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) {
    const byDate = pick(
      entries.filter((e) => e.date === segment || e.name.startsWith(`${segment}-`)),
      "date",
    )
    if (byDate) return byDate
  }

  return null
}

function toRef(
  segment: string,
  match: SegmentMatch | null,
  fragment?: string,
  episodeSegment?: string,
): ResolvedEpisodeRef {
  if (!match) return { segment, resolved: false }
  const { entry, matchedBy, alternates } = match
  const segmentPart = episodeSegment ? `?${EPISODE_SEGMENT_PARAM}=${encodeURIComponent(episodeSegment)}` : ""
  // Encoded, so nothing in a fragment can end the URL or the line it is printed on.
  const fragmentPart = fragment ? `#${encodeURI(fragment)}` : ""
  return {
    segment,
    resolved: true,
    matchedBy,
    name: entry.name,
    number: entry.number,
    title: entry.title,
    date: entry.date,
    direction: entry.direction,
    theme: entry.theme,
    route: `/chronicle/${encodeURIComponent(entry.name)}${segmentPart}${fragmentPart}`,
    alternates,
  }
}

/**
 * Resolve an already-parsed URI against the catalog.
 *
 * Resolution runs over `episodeSegments`, so an artifact reference resolves
 * its episode exactly as a plain reference does — the reserved segment is
 * stripped before matching, never matched against a folder. A chapter is
 * stripped the same way, and the route opens the room on it.
 */
export function resolveChronicleRef(
  parsed: ParsedChronicleUri,
  entries: ResolvableEpisode[],
): ChronicleResolution {
  const segments = parsed.episodeSegments
  const targetSegment = segments[segments.length - 1]
  const match = endsInALostNumber(segments) ? null : matchSegment(targetSegment, entries)
  const target = toRef(targetSegment, match, parsed.fragment, parsed.episodeSegment)
  const waypoints = segments.slice(0, -1).map((s) => toRef(s, matchSegment(s, entries)))
  return { resolved: target.resolved, matchedBy: target.matchedBy, target, waypoints }
}

/** One-call convenience: raw URI string → resolution, or null if unparseable. */
export function resolveChronicleUri(
  uri: string,
  entries: ResolvableEpisode[],
): { parsed: ParsedChronicleUri; resolution: ChronicleResolution } | null {
  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) return null
  return { parsed, resolution: resolveChronicleRef(parsed, entries) }
}

// ── Wheel references: ceremonies and circles (SPEC §9, jgwill/Miadi#680) ──
//
// `miadi-ceremony:<id>` and `miadi-circle:<id>` carry the wheel id exactly as
// the wheel stores it. Rootless is canonical because a circle id cannot live
// behind `//`: new URL("miadi-circle://circle:1790153219791:zv10r2") throws,
// reading `circle` as a host and the rest as a port. `//` is accepted on
// input and normalized away. Same grammar as the web surface's
// app/chronicle/lib/dsl.ts.

export type WheelRefKind = "ceremony" | "circle"

// [1]=kind [2]=id [3]=query [4]=fragment
const WHEEL_URI_RE =
  /^miadi-(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~-]+(?::[A-Za-z0-9._~-]+)*)\/?(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

export interface ParsedWheelRef {
  uri: string
  /** Rootless, id verbatim: what a caller should persist or cite. */
  canonical: string
  kind: WheelRefKind
  id: string
  query: Record<string, string>
  options: Record<string, string>
  fragment?: string
}

export function isWheelRefUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-(ceremony|circle):/i.test(href)
}

export function canonicalWheelRef(kind: WheelRefKind, id: string): string {
  return `miadi-${kind}:${id}`
}

/** Parse one ceremony or circle URI. Returns null on anything malformed — never throws. */
export function parseWheelRefUri(uri: string): ParsedWheelRef | null {
  const m = WHEEL_URI_RE.exec(uri.trim())
  if (!m || !m[2]) return null
  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  for (const pair of (m[3] ?? "").split("&")) {
    if (!pair) continue
    const eq = pair.indexOf("=")
    const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
    const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
    if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
    else query[key] = value
  }
  const kind = m[1].toLowerCase() as WheelRefKind
  return {
    uri: uri.trim(),
    canonical: canonicalWheelRef(kind, m[2]),
    kind,
    id: m[2],
    query,
    options,
    fragment: m[4] || undefined,
  }
}
