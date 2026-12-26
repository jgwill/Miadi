/**
 * @miadi/reference-ui — the presentation half of Miadi references.
 *
 * `@miadi/inquiry-weave/references` owns the ADDRESS: parse, scan, fold
 * `{{ … }}` directives. This package owns how a reference LOOKS once a
 * resolver has answered: a view model, an HTML renderer with no framework,
 * and (on `./react`) React components with the same markup.
 *
 * The split is the Dexter reference model's: what a link points to and how it
 * is presented are separate layers with separate interfaces. Finding the
 * target is the host's job, because only the host knows who is reading — the
 * Miadi app reads its catalog on disk as the viewer, a review service asks a
 * public front. So nothing here holds a URL, a token or a chronicle root.
 * `createRemoteResolver` takes the front as an argument.
 *
 * Ref: jgwill/Miadi#713. Grounding: foundations/resource-addressing-and-terminal-hypermedia/.
 */

import {
  findTextReferences,
  foundationRoute,
  isFoundationUri,
  isMiadiChronicleUri,
  isWheelRefUri,
  linkBareReferences,
  parseFoundationUri,
  parseMiadiChronicleUri,
  parseWheelRefUri,
  transformDirectives,
  artefactOpenRoute,
  canonicalRiseRef,
  isArtefactUri,
  isRiseUri,
  parseArtefactUri,
  parseRiseUri,
  canonicalCapabilityRef,
  isCapabilityUri,
  parseCapabilityUri,
  type ParsedCapabilityUri,
  canonicalFeatureRef,
  isFeatureUri,
  parseFeatureUri,
  type ParsedFeatureUri,
  NOTHING_OPEN_TO_YOU,
  canonicalUniverseRef,
  isUniverseUri,
  parseUniverseUri,
  type ParsedUniverseUri,
  canonicalTmuxRef,
  isTmuxUri,
  parseTmuxUri,
  type ParsedTmuxUri,
  canonicalPersonRef,
  isPersonUri,
  parsePersonUri,
  personRecordRoute,
  type ParsedPersonUri,
  type ChronicleResolution,
  type ParsedArtefactUri,
  type ParsedChronicleUri,
  type ParsedFoundationUri,
  type ParsedWheelRef,
} from "@miadi/inquiry-weave/references"

export type ReferenceScheme = "chronicle" | "foundation" | "ceremony" | "circle" | "notebook" | "prototype" | "pde" | "review" | "tracing" | "rise" | "capability" | "feature" | "universe" | "tmux" | "person"
export type ReferenceShow = "chip" | "card"

interface ViewBase {
  /** The URI as written. Rendered into `data-miadi-uri`. */
  uri: string
  /** The author's label (`mc.label`), when one was given. */
  label?: string
  /** What the reference shows when no label and no link text exist. */
  fallback: string
  show: ReferenceShow
  highlight: boolean
}

export interface EpisodeReferenceView extends ViewBase {
  kind: "episode"
  href: string
  /** `ep 550`, or the folder name when the episode carries no number. */
  badge: string
  name: string
  title?: string
  date?: string
  direction?: string
  theme?: string
  /** Waypoints the path travelled through, `ep 092 → ep 126`. */
  via: string[]
}

export interface FoundationReferenceView extends ViewBase {
  kind: "foundation"
  href: string
  slug: string
  file?: string
  title?: string
  /** The `@miadi/foundations` version the page was read from. */
  version?: string
  fields: string[]
  /** Set for a packet an episode wrote itself: the episode's badge. */
  episode?: string
}

export interface WheelReferenceView extends ViewBase {
  kind: "wheel"
  wheel: "ceremony" | "circle"
  id: string
  /** The page that asks the reader for their seat. Nothing of the record is shown. */
  href: string
}

/**
 * An artefact an episode holds beside its text: a Deep Diver notebook, a
 * prototype, a tracing resource (jgwill/Miadi#769). The chip's href is the
 * host's open door, so the reader's browser never carries a Google URL, a
 * provider page or a project id; the door redirects to what the reader may see.
 */
/** An artefact address as this package reads it: a parsed `miadi-notebook:` / `miadi-prototype:` / `miadi-pde:` / `miadi-review:` / `miadi-tracing:` URI, a `miadi-capability:`, `miadi-feature:`, `miadi-universe:` or `miadi-tmux:` address, or a `rise://` spec address. */
export interface ArtefactAddress {
  uri: string
  canonical: string
  kind: "notebook" | "prototype" | "pde" | "review" | "tracing" | "rise" | "capability" | "feature" | "universe" | "tmux" | "person"
  id: string
  /** For a `rise://`, `miadi-capability:`, `miadi-feature:` or `miadi-tmux:` address: the canonical address without options, for the open door. */
  bare?: string
  tracing?: { domain: string; resource: string; id: string; version?: number }
  query: Record<string, string>
  options: Record<string, string>
  fragment?: string
}

export interface ArtefactReferenceView extends ViewBase {
  kind: "artefact"
  artefact: "notebook" | "prototype" | "pde" | "review" | "tracing" | "rise" | "capability" | "feature" | "universe" | "tmux" | "person"
  href: string
  /** A notebook uuid, a prototype slug, a PDE or review uuid, or `<domain>/<resource>/<id>`. */
  id: string
  title?: string
  /** The badge of the episode holding it, `ep 120`. */
  episode?: string
  /** For a tracing resource: `trace`, `prompt`, … */
  resource?: string
  /** For a tracing resource: `ceremony`, `story`, `eng`. */
  domain?: string
  /** For a tracing resource: the provider's id, a prompt's name. */
  resourceId?: string
  version?: number
  /** For a capability: what the repository provides it as (`package`, `cli`, `skill`). */
  capabilityKind?: string
  /** For a capability or a feature: `owner/repo`. */
  repository?: string
  /** For a feature: its stage, when the hub states one (`specified`, `prototype`, …). */
  stage?: string
  /** For a capability: the version released, when the registry knows it. */
  release?: string
  /** For a capability or a feature: what its row says it is (at most 55 words), when the reader may know it. */
  statement?: string
  /** For a person: `human` or `agent`. */
  being?: string
  /** For an address in a universe: the title of that universe. */
  universe?: string
}

export interface UnresolvedReferenceView extends ViewBase {
  kind: "unresolved"
  scheme: ReferenceScheme
  /** Why, for the title attribute. */
  reason: string
  /** What shows in place of "(unresolved)" when the host knows why: a tmux session's `account@host` on another front. */
  note?: string
}

export type ReferenceView = EpisodeReferenceView | FoundationReferenceView | WheelReferenceView | ArtefactReferenceView | UnresolvedReferenceView

/** True for the schemes this package renders: chronicle, foundation, ceremony, circle, and the artefact schemes. */
export function isReferenceUri(url: string | undefined): boolean {
  return isMiadiChronicleUri(url) || isFoundationUri(url) || isWheelRefUri(url) || isArtefactUri(url) || isRiseUri(url) || isCapabilityUri(url) || isFeatureUri(url) || isUniverseUri(url) || isTmuxUri(url) || isPersonUri(url)
}

/**
 * A markdown renderer's URL filter that lets the four schemes through and
 * hands everything else to the host's own filter. react-markdown strips
 * unknown schemes by default, which would blank every reference.
 */
export function referenceUrlTransform(fallback: (url: string) => string): (url: string) => string {
  return (url) => (isReferenceUri(url) ? url : fallback(url))
}

/**
 * The href a view may carry: a path on this host (`/x`, never `//x`), made
 * absolute on `base` when one is given, or an http(s) URL on `base`'s own
 * origin. Anything else — `javascript:`, `//evil.example`, another origin —
 * is refused, and the view renders unresolved. A resolver's answer is data
 * from the network, and the HTML renderer cannot rely on React's own
 * `javascript:` guard (jgwill/Miadi#713 review, F1).
 */
export function safeHref(route: unknown, base?: string): string | null {
  if (typeof route !== "string" || /[\u0000-\u001f\u007f\s\\]/.test(route)) return null
  if (/^\/(?!\/)/.test(route)) return base ? `${base.replace(/\/+$/, "")}${route}` : route
  if (!base) return null
  try {
    const url = new URL(route)
    const origin = new URL(base).origin
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === origin ? url.href : null
  } catch {
    return null
  }
}
const showOf = (options: Record<string, string>): ReferenceShow => (options.show === "card" ? "card" : "chip")
const pad = (n: number) => String(n).padStart(3, "0")

function base(uri: string, options: Record<string, string>, fallback: string): ViewBase {
  return {
    uri,
    ...(options.label ? { label: options.label } : {}),
    fallback,
    show: showOf(options),
    highlight: options.highlight === "true",
  }
}

export function unresolvedView(uri: string, scheme: ReferenceScheme, reason: string, options: Record<string, string> = {}, fallback?: string): UnresolvedReferenceView {
  return { kind: "unresolved", scheme, reason, ...base(uri, options, fallback ?? uri.replace(/^miadi-[a-z]+:(\/\/)?/i, "")) }
}

/** `chapter-03-asgo` → ` · chapter 3`; nothing when the address names no segment. */
function segmentBadge(segment: string | undefined): string {
  const named = /^(chapter|interlude|part)-0*(\d+)/i.exec(segment ?? "")
  return named ? ` · ${named[1]!.toLowerCase()} ${named[2]}` : ""
}

/**
 * The view of an episode reference, from a parse and a resolution
 * (`resolveChronicleRef`, or the `resolution` field of `/api/chronicle/resolve`).
 * `base` makes the room route absolute for a host on another origin.
 */
export function episodeReferenceView(
  parsed: ParsedChronicleUri,
  resolution: ChronicleResolution,
  options: { base?: string } = {},
): EpisodeReferenceView | UnresolvedReferenceView {
  const target = resolution?.target
  const waypoints = Array.isArray(resolution?.waypoints) ? resolution.waypoints : []
  const href = target?.resolved === true && typeof target.name === "string" ? safeHref(target.route, options.base) : null
  if (!target || !href) {
    return unresolvedView(parsed.uri, "chronicle", `Unresolved chronicle reference: ${parsed.uri}`, parsed.options, parsed.episodePath)
  }
  const title = typeof target.title === "string" ? target.title : undefined
  return {
    kind: "episode",
    // A bare mention or a link with no words of its own shows the title.
    ...base(parsed.uri, parsed.options, title ?? parsed.episodePath),
    href,
    // A chapter's address says which chapter beside its episode (SPEC §15).
    badge: `${typeof target.number === "number" ? `ep ${pad(target.number)}` : target.name!}${segmentBadge(parsed.episodeSegment)}`,
    name: target.name!,
    ...(title ? { title } : {}),
    ...(typeof target.date === "string" ? { date: target.date } : {}),
    ...(typeof target.direction === "string" ? { direction: target.direction } : {}),
    ...(typeof target.theme === "string" ? { theme: target.theme } : {}),
    via: waypoints.map((w) => (typeof w?.number === "number" ? `ep ${w.number}` : String(w?.segment ?? ""))),
  }
}

/** What a host knows about one packet: from `@miadi/foundations`, or the `foundation` field of `/api/chronicle/resolve`. */
export interface FoundationInfo {
  slug: string
  exists: boolean
  title?: string
  version?: string
  fields?: string[]
  /** Route of the packet or file page; defaults to `/foundations/<slug>[/<file>]`. */
  route?: string
}

export function foundationReferenceView(
  parsed: ParsedFoundationUri,
  info: FoundationInfo | null,
  options: { base?: string } = {},
): FoundationReferenceView | UnresolvedReferenceView {
  const fallback = parsed.file ? `${parsed.slug}/${parsed.file}` : parsed.slug
  const href = info && info.exists === true ? safeHref(info.route ?? foundationRoute(parsed), options.base) : null
  if (!info || !href) {
    return unresolvedView(parsed.uri, "foundation", `Unresolved foundation reference: ${parsed.uri}`, parsed.options, fallback)
  }
  const title = typeof info.title === "string" ? info.title : undefined
  return {
    kind: "foundation",
    ...base(parsed.uri, parsed.options, title && !parsed.file ? title : fallback),
    href,
    slug: parsed.slug,
    ...(parsed.file ? { file: parsed.file } : {}),
    ...(title ? { title } : {}),
    ...(typeof info.version === "string" ? { version: info.version } : {}),
    fields: Array.isArray(info.fields) ? info.fields.filter((f): f is string => typeof f === "string") : [],
  }
}

/**
 * An episode's own packet, `miadi-chronicle:<ep>/foundations/<topic>`: a
 * foundation chip whose page is the episode room opened on the packet README.
 */
export function episodeFoundationView(
  parsed: ParsedChronicleUri,
  resolution: ChronicleResolution,
  info: { title?: string; exists: boolean; hasReadme?: boolean },
  options: { base?: string } = {},
): FoundationReferenceView | UnresolvedReferenceView {
  const topic = parsed.artifactName ?? ""
  const episode = episodeReferenceView(parsed, resolution, options)
  if (episode.kind !== "episode" || !info.exists || !topic) {
    return unresolvedView(parsed.uri, "chronicle", `Unresolved episode foundation: ${parsed.uri}`, parsed.options, topic || parsed.episodePath)
  }
  const title = typeof info.title === "string" ? info.title : undefined
  return {
    kind: "foundation",
    ...base(parsed.uri, parsed.options, title ?? topic),
    // The room's own `?file=` door, its query placed before any fragment, and
    // only when the packet has a README to open (#713, V9).
    href: info.hasReadme === false ? episode.href : withQuery(episode.href, `file=${encodeURIComponent(`foundations/${topic}/README.md`)}`),
    slug: topic,
    ...(title ? { title } : {}),
    fields: [],
    episode: episode.badge,
  }
}

/** What a host knows about one artefact: the `artefact` field of `/api/chronicle/resolve`. Never an editing URL, never a provider project id. */
export interface ArtefactInfo {
  kind: "notebook" | "prototype" | "pde" | "review" | "tracing" | "rise" | "capability" | "feature" | "universe" | "tmux" | "person"
  id: string
  exists: boolean
  title?: string
  /** The episode holding it. */
  episode?: { name: string; number?: number }
  /** Where the chip points; defaults to the host's open door for the address. */
  route?: string
  resource?: string
  domain?: string
  version?: number
  /** For a capability: the version released, when the registry knows it. */
  release?: string
  /** For a capability or a feature: what its row says it is, when the reader may know it. */
  statement?: string
  /** For a feature: its stage, when the hub states one. */
  stage?: string
  /** For a person: `human` or `agent`, as the identity directory says. */
  being?: string
  /** For an address in a universe: the title of that universe, when the reader may enter it. */
  universe?: string
}

export function artefactReferenceView(
  parsed: ArtefactAddress | ParsedArtefactUri,
  info: ArtefactInfo | null,
  options: { base?: string } = {},
): ArtefactReferenceView | UnresolvedReferenceView {
  const short = parsed.kind === "tracing" ? (parsed.tracing?.id ?? parsed.id) : parsed.kind === "notebook" || parsed.kind === "pde" || parsed.kind === "review" ? parsed.id.slice(0, 8) : parsed.kind === "rise" ? parsed.id.replace(/^[^/]+\/[^/]+\//, "") : parsed.kind === "capability" ? parsed.id.split("/").slice(3).join("/") : parsed.kind === "feature" ? parsed.id.split("/").slice(2).join("/") : parsed.kind === "tmux" ? parsed.id.slice(parsed.id.indexOf(":") + 1) : parsed.kind === "person" ? parsed.id.split(":").pop()! : parsed.id
  const door = parsed.kind === "person" ? personRecordRoute(parsed.id) : parsed.kind === "rise" || parsed.kind === "capability" || parsed.kind === "feature" || parsed.kind === "universe" || parsed.kind === "tmux" ? `/api/chronicle/open?uri=${encodeURIComponent((parsed as ArtefactAddress).bare ?? parsed.canonical)}` : artefactOpenRoute(parsed as ParsedArtefactUri)
  const href = info && info.exists === true ? safeHref(info.route ?? door, options.base) : null
  // A tmux session this front's cockpit does not show is a valid address, not a failed one: it says where it lives.
  if (parsed.kind === "tmux" && info && info.exists === false && info.id === parsed.id) {
    const at = parsed.id.slice(0, parsed.id.indexOf(":"))
    const [account, host] = at.split("@") as [string, string]
    return { ...unresolvedView(parsed.uri, "tmux", `${parsed.id}: this front's cockpit does not show it. Open it as ${account} on ${host}.`, parsed.options, short), note: at }
  }
  // The same words for an address that does not exist and one that is not open to this reader (jgwill/Miadi#1264, V3).
  if (parsed.kind === "universe" && !href) {
    return { ...unresolvedView(parsed.uri, "universe", NOTHING_OPEN_TO_YOU, parsed.options, short), note: "(nothing open to you here)" }
  }
  if (!info || !href) {
    return unresolvedView(parsed.uri, parsed.kind, `Unresolved ${parsed.kind} reference: ${parsed.uri}`, parsed.options, short)
  }
  const title = typeof info.title === "string" ? info.title : undefined
  const number = info.episode && typeof info.episode.number === "number" ? info.episode.number : undefined
  return {
    kind: "artefact",
    artefact: parsed.kind,
    ...base(parsed.uri, parsed.options, title ?? short),
    href,
    id: parsed.id,
    ...(title ? { title } : {}),
    ...(info.episode ? { episode: number !== undefined ? `ep ${pad(number)}` : info.episode.name } : {}),
    ...(parsed.tracing ? { resource: parsed.tracing.resource, domain: parsed.tracing.domain, resourceId: parsed.tracing.id, ...(parsed.tracing.version !== undefined ? { version: parsed.tracing.version } : {}) } : {}),
    ...(parsed.kind === "universe" && typeof info.universe === "string" ? { universe: info.universe } : {}),
    ...(parsed.kind === "person" && typeof info.being === "string" ? { being: info.being } : {}),
    ...(parsed.kind === "capability"
      ? {
          capabilityKind: parsed.id.split("/")[2],
          repository: parsed.id.split("/").slice(0, 2).join("/"),
          ...(typeof info.release === "string" ? { release: info.release } : {}),
          ...(typeof info.statement === "string" ? { statement: info.statement } : {}),
        }
      : {}),
    ...(parsed.kind === "feature"
      ? {
          repository: parsed.id.split("/").slice(0, 2).join("/"),
          ...(typeof info.stage === "string" ? { stage: info.stage } : {}),
          ...(typeof info.statement === "string" ? { statement: info.statement } : {}),
        }
      : {}),
  }
}

/** A `miadi-person:` address as an artefact address, the shape `artefactReferenceView` takes (jgwill/Miadi#1058). */
export function personArtefactAddress(parsed: ParsedPersonUri): ArtefactAddress {
  return {
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: "person",
    id: parsed.id,
    bare: canonicalPersonRef(parsed.id),
    query: parsed.query,
    options: parsed.options,
    ...(parsed.fragment ? { fragment: parsed.fragment } : {}),
  }
}

/** A `miadi-tmux:` address as an artefact address, the shape `artefactReferenceView` takes. */
export function tmuxArtefactAddress(parsed: ParsedTmuxUri): ArtefactAddress {
  return {
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: "tmux",
    id: parsed.id,
    bare: canonicalTmuxRef(parsed),
    query: parsed.query,
    options: parsed.options,
    ...(parsed.fragment ? { fragment: parsed.fragment } : {}),
  }
}

/** A `miadi-feature:` address as an artefact address, the shape `artefactReferenceView` takes (jgwill/medicine-wheel#195). */
export function featureArtefactAddress(parsed: ParsedFeatureUri): ArtefactAddress {
  return {
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: "feature",
    id: parsed.id,
    bare: canonicalFeatureRef(parsed),
    query: parsed.query,
    options: parsed.options,
    ...(parsed.fragment ? { fragment: parsed.fragment } : {}),
  }
}

/** A `miadi-universe:` address as an artefact address, the shape `artefactReferenceView` takes (jgwill/Miadi#1264). */
export function universeArtefactAddress(parsed: ParsedUniverseUri): ArtefactAddress {
  return {
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: "universe",
    id: parsed.id,
    bare: canonicalUniverseRef(parsed),
    query: parsed.query,
    options: parsed.options,
    ...(parsed.fragment ? { fragment: parsed.fragment } : {}),
  }
}

/** A `miadi-capability:` address as an artefact address, the shape `artefactReferenceView` takes. */
export function capabilityArtefactAddress(parsed: ParsedCapabilityUri): ArtefactAddress {
  return {
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: "capability",
    id: parsed.id,
    bare: canonicalCapabilityRef(parsed),
    query: parsed.query,
    options: parsed.options,
    ...(parsed.fragment ? { fragment: parsed.fragment } : {}),
  }
}

export function wheelReferenceView(parsed: ParsedWheelRef, route: string, options: { base?: string } = {}): WheelReferenceView | UnresolvedReferenceView {
  const href = safeHref(route, options.base)
  if (!href) return unresolvedView(parsed.uri, parsed.kind, `Unresolved ${parsed.kind} reference: ${parsed.uri}`, parsed.options, parsed.kind)
  return {
    kind: "wheel",
    wheel: parsed.kind,
    id: parsed.id,
    href,
    ...base(parsed.uri, parsed.options, parsed.kind),
  }
}

/** Put a query before the fragment of an href. */
export function withQuery(href: string, query: string): string {
  const hash = href.indexOf("#")
  const head = hash === -1 ? href : href.slice(0, hash)
  const tail = hash === -1 ? "" : href.slice(hash)
  return `${head}${head.includes("?") ? "&" : "?"}${query}${tail}`
}

// ── HTML ─────────────────────────────────────────────────────────────────────

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]!)
}

const DIRECTIONS = new Set(["east", "south", "west", "north"])

/** Class names, shared by the HTML renderer and the React components so the markup is one. */
export function referenceClasses(view: ReferenceView): string {
  if (view.kind === "unresolved") return `mr-ref mr-ref--chip mr-ref--unresolved not-prose`
  const dir = view.kind === "episode" && view.direction && DIRECTIONS.has(view.direction) ? ` mr-dir-${view.direction}` : ""
  const highlight = view.highlight ? " mr-ref--highlight" : ""
  const art = view.kind === "artefact" ? ` mr-art-${view.artefact}` : ""
  return `mr-ref mr-ref--${view.show} mr-ref--${view.kind}${dir}${art}${highlight} not-prose`
}

/** The text pieces a view shows, in order. Both renderers place these and nothing else. */
export interface ReferenceParts {
  badge: string
  label: string
  title?: string
  meta?: string
  note?: string
  tooltip: string
}

/**
 * What a view shows. `text` is the link text a markdown author wrote
 * (`[text](uri)`), which outranks the fallback but not an explicit `mc.label`.
 */
export function referenceParts(view: ReferenceView, text?: string): ReferenceParts {
  // A bare mention linked to itself has no words of its own (#713 review, F10).
  const words = text && !isReferenceUri(text.trim()) ? text : undefined
  const label = view.label || words || view.fallback
  switch (view.kind) {
    case "unresolved":
      return { badge: view.scheme === "tmux" ? "❯ tmux" : view.scheme === "person" ? "☺ person" : view.scheme === "foundation" ? "◇" : view.scheme === "notebook" ? "▤" : view.scheme === "prototype" ? "▣" : view.scheme === "pde" ? "⋔" : view.scheme === "review" ? "▥" : view.scheme === "tracing" ? "⌁" : view.scheme === "rise" ? "▧" : view.scheme === "capability" ? "⬡" : view.scheme === "feature" ? "⬢ feature" : view.scheme === "universe" ? "◎" : "⟐", label, note: view.note ?? "(unresolved)", tooltip: view.reason }
    case "artefact": {
      if (view.artefact === "capability") {
        const badge = `⬡ ${view.capabilityKind ?? "capability"}`
        const name = view.title ?? view.id.split("/").slice(3).join("/")
        const where = [view.repository, view.release].filter(Boolean).join(" @ ")
        return view.show === "card"
          ? { badge, label, title: view.label || name, meta: where, tooltip: view.statement ?? `${name} (${where})` }
          : { badge, label, tooltip: `${name} (${where})${view.statement ? `: ${view.statement}` : ""}` }
      }
      if (view.artefact === "feature") {
        const badge = "⬢ feature"
        const name = view.title ?? view.id.split("/").slice(2).join("/")
        const where = [view.repository, view.stage].filter(Boolean).join(" · ")
        return view.show === "card"
          ? { badge, label, title: view.label || name, meta: where, tooltip: view.statement ?? `${name} (${where})` }
          : { badge, label, tooltip: `${name} (${where})${view.statement ? `: ${view.statement}` : ""}` }
      }
      if (view.artefact === "universe") {
        const where = view.universe ?? view.id.split("/")[0]!
        const badge = `◎ ${view.episode ?? "universe"}`
        const name = view.title ?? view.id
        // The name of the universe goes with every episode of it, so two episodes 12 are never taken for one another.
        // It is in the label, which wraps on a phone, and not in the badge, which never does.
        return view.show === "card"
          ? { badge, label, title: view.label || name, meta: [name === where ? "" : where, view.id].filter(Boolean).join(" · "), tooltip: `${name} (${where})` }
          : { badge, label: label === where ? label : `${label} · ${where}`, tooltip: `${name} (${view.id})` }
      }
      if (view.artefact === "person") {
        const badge = `☺ ${view.being ?? "person"}`
        const name = view.title ?? view.id
        return view.show === "card"
          ? { badge, label, title: view.label || name, meta: view.id, tooltip: `${name} (${view.id})` }
          : { badge, label, tooltip: `${name} (${view.id})` }
      }
      if (view.artefact === "tmux") {
        const badge = "❯ tmux"
        return view.show === "card"
          ? { badge, label, title: view.label || view.id.slice(view.id.indexOf(":") + 1), meta: view.id.slice(0, view.id.indexOf(":")), tooltip: view.id }
          : { badge, label, tooltip: view.id }
      }
      const glyph = view.artefact === "notebook" ? "▤" : view.artefact === "prototype" ? "▣" : view.artefact === "pde" ? "⋔" : view.artefact === "review" ? "▥" : view.artefact === "rise" ? "▧" : "⌁"
      const kind = view.artefact === "tracing" ? `${view.resource ?? "tracing"} · ${view.domain ?? ""}`.replace(/ · $/, "") : view.artefact === "rise" ? "spec" : view.artefact === "pde" ? "PDE" : view.artefact
      const badge = `${glyph} ${kind}${view.episode ? ` · ${view.episode}` : ""}`
      const name = view.title ?? view.resourceId ?? view.id
      const meta = [view.artefact === "tracing" ? (view.resourceId ?? view.id) : "", view.version !== undefined ? `v${view.version}` : ""].filter(Boolean).join(" · ")
      return view.show === "card"
        ? { badge, label, title: view.label || name, meta, tooltip: name }
        : { badge, label, tooltip: `${name}${view.episode ? ` (${view.episode})` : ""}` }
    }
    case "wheel":
      return { badge: view.wheel === "ceremony" ? "◆" : "○", label, tooltip: `${view.wheel} ${view.id}: its page asks for your seat` }
    case "episode": {
      const meta = [
        view.label && view.title && view.label !== view.title ? view.title : "",
        view.date ?? "",
        view.theme ?? "",
        view.via.length > 0 ? `via ${view.via.join(" → ")}` : "",
      ].filter(Boolean).join(" · ")
      return view.show === "card"
        ? { badge: `⟐ ${view.badge}${view.direction ? ` · ${view.direction}` : ""}`, label, title: view.label || view.title || label, meta, tooltip: view.title ?? view.name }
        : { badge: `⟐ ${view.badge}`, label, tooltip: `${view.title ?? view.name}${view.date ? ` (${view.date})` : ""}` }
    }
    case "foundation": {
      const kind = view.episode ? `foundation · ${view.episode}` : "foundation"
      // A package number reads `v0.1.6`; a source commit reads `at a9cf5d29b4c9`.
      const version = view.version ? (/^\d+\.\d+/.test(view.version) ? `v${view.version}` : `at ${view.version}`) : ""
      const meta = [view.file ?? "", view.fields.slice(0, 3).join(" · "), version].filter(Boolean).join(" · ")
      return view.show === "card"
        ? { badge: `◇ ${kind}`, label, title: view.label || view.title || label, meta, tooltip: view.title ?? view.slug }
        : { badge: `◇ ${kind}`, label, tooltip: `${view.title ?? view.slug}${view.file ? ` · ${view.file}` : ""}` }
    }
  }
}

/** One reference as an HTML string, for hosts without React. Every text is escaped. */
export function renderReferenceHtml(view: ReferenceView, text?: string): string {
  const p = referenceParts(view, text)
  const cls = referenceClasses(view)
  const data = `data-miadi-uri="${escapeHtml(view.uri)}" data-miadi-resolved="${view.kind === "unresolved" ? "false" : "true"}"`
  if (view.kind === "unresolved") {
    return `<span class="${cls}" title="${escapeHtml(p.tooltip)}" ${data}><span class="mr-ref__badge">${escapeHtml(p.badge)}</span> <span class="mr-ref__label">${escapeHtml(p.label)}</span> <span class="mr-ref__note">${escapeHtml(p.note!)}</span></span>`
  }
  const head = `<a class="${cls}" href="${escapeHtml(view.href)}" title="${escapeHtml(p.tooltip)}" ${data}>`
  if (view.show === "card" && view.kind !== "wheel") {
    return `${head}<span class="mr-ref__badge">${escapeHtml(p.badge)}</span><span class="mr-ref__title">${escapeHtml(p.title!)}</span>${p.meta ? `<span class="mr-ref__meta">${escapeHtml(p.meta)}</span>` : ""}</a>`
  }
  return `${head}<span class="mr-ref__badge">${escapeHtml(p.badge)}</span> <span class="mr-ref__label">${escapeHtml(p.label)}</span></a>`
}

// ── Resolution over HTTP ─────────────────────────────────────────────────────

/** The answer of `GET <front>/api/chronicle/resolve?uri=…`, the fields this package reads. */
export interface ResolveAnswer {
  ok: boolean
  uri?: string
  resolution?: ChronicleResolution
  foundation?: FoundationInfo
  /** For `<ep>/foundations/<topic>`: the episode's own packet. */
  episodeFoundation?: { slug: string; title?: string; exists: boolean; hasReadme?: boolean }
  /** For a notebook, prototype, PDE, review or tracing address. */
  artefact?: ArtefactInfo
  /** For a review address: every episode the reader may see that holds it. Read it with `referenceHolders`. */
  holders?: ReferenceHolder[]
  wheelRef?: { kind: "ceremony" | "circle"; id: string; route: string }
}

/** An episode holding an artefact, as the resolve door names it to this reader. */
export interface ReferenceHolder {
  /** The episode folder, `2026-10-10-episode-552-what-an-episode-holds`. */
  episode: string
  number?: number
  /** What the episode uses it for, kebab-case: `discusses`. */
  relation?: string
  /** The version the episode recorded using. */
  version?: number
}

const EPISODE_FOLDER = /^[0-9]{4}-[0-9]{2}-[0-9]{2}-episode-[0-9]{1,5}(?:-[a-z0-9-]{0,200})?$/
const RELATION = /^[a-z][a-z0-9-]{0,119}$/

/**
 * The holders of a resolver's answer, each field checked: the answer is data
 * from the network, so a holder of the wrong shape is dropped and a field of
 * the wrong shape is left out. A host builds an "in the chronicle" line from
 * them, e.g. `miadi-chronicle:<number>` links rendered as chips.
 */
export function referenceHolders(answer: ResolveAnswer | null): ReferenceHolder[] {
  const list = isObject(answer) && Array.isArray(answer.holders) ? answer.holders : []
  const out: ReferenceHolder[] = []
  for (const h of list.slice(0, 50)) {
    if (!isObject(h) || typeof h.episode !== "string" || !EPISODE_FOLDER.test(h.episode)) continue
    out.push({
      episode: h.episode,
      ...(typeof h.number === "number" && Number.isSafeInteger(h.number) && h.number >= 0 ? { number: h.number } : {}),
      ...(typeof h.relation === "string" && RELATION.test(h.relation) ? { relation: h.relation } : {}),
      ...(typeof h.version === "number" && Number.isSafeInteger(h.version) && h.version > 0 ? { version: h.version } : {}),
    })
  }
  return out
}

/** Answers one reference URI, or null when the front could not be asked. */
export type ReferenceResolver = (uri: string) => Promise<ResolveAnswer | null>

/**
 * A resolver over a Miadi front's public resolve door. The front is an
 * argument, never a default: `createRemoteResolver({ origin: process.env.MIADI_PUBLIC_URL })`.
 * Only that origin is asked. A failure answers null, which renders as an
 * unresolved chip: a broken reference is data, never a page error.
 */
export function createRemoteResolver(options: {
  /** The front to ask. Missing or empty: every reference renders unresolved, nothing throws. */
  origin: string | undefined
  fetch?: typeof fetch
  timeoutMs?: number
  /** Extra fetch options, e.g. `{ next: { revalidate: 300 } }` on Next.js. */
  init?: RequestInit & Record<string, unknown>
}): ReferenceResolver {
  // `process.env.MIADI_PUBLIC_URL` unset on a deployment must cost chips,
  // not the page (reported by the review service on jgwill/Miadi#713).
  if (!options.origin?.trim()) return async () => null
  const origin = options.origin.trim().replace(/\/+$/, "")
  const doFetch = options.fetch ?? fetch
  return async (uri) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000)
    try {
      // A Headers instance or a tuple list survives the merge (#713 review, F11).
      const headers = new Headers(options.init?.headers)
      headers.set("accept", "application/json")
      const response = await doFetch(`${origin}/api/chronicle/resolve?uri=${encodeURIComponent(uri)}`, {
        ...options.init,
        signal: controller.signal,
        headers,
      })
      if (!response.ok) return null
      const body: unknown = await response.json()
      return body && typeof body === "object" ? (body as ResolveAnswer) : null
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** A resolution as far as this package reads it, or undefined (#713 review, F5). */
function resolutionOf(value: unknown): ChronicleResolution | undefined {
  if (!isObject(value) || !isObject(value.target) || typeof value.target.resolved !== "boolean") return undefined
  return {
    resolved: value.resolved === true,
    target: value.target as unknown as ChronicleResolution["target"],
    waypoints: Array.isArray(value.waypoints) ? (value.waypoints.filter(isObject) as unknown as ChronicleResolution["waypoints"]) : [],
  }
}

/**
 * The view a resolver's answer makes for one URI. The answer is data from the
 * network: a field of the wrong shape makes the reference unresolved, never a
 * thrown page. `base` makes relative routes absolute.
 */
export function viewFromAnswer(uri: string, answer: ResolveAnswer | null, options: { base?: string } = {}): ReferenceView | null {
  const a: Record<string, unknown> = isObject(answer) ? answer : {}
  const artefact = parseArtefactUri(uri)
  if (artefact) {
    const info = isObject(a.artefact) && a.artefact.id === artefact.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(artefact, info, options)
  }
  const capability = parseCapabilityUri(uri)
  if (capability) {
    const info = isObject(a.artefact) && a.artefact.kind === "capability" && a.artefact.id === capability.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(capabilityArtefactAddress(capability), info, options)
  }
  const feature = parseFeatureUri(uri)
  if (feature) {
    const info = isObject(a.artefact) && a.artefact.kind === "feature" && a.artefact.id === feature.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(featureArtefactAddress(feature), info, options)
  }
  const universe = parseUniverseUri(uri)
  if (universe) {
    const info = isObject(a.artefact) && a.artefact.kind === "universe" && a.artefact.id === universe.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(universeArtefactAddress(universe), info, options)
  }
  const person = parsePersonUri(uri)
  if (person) {
    const info = isObject(a.artefact) && a.artefact.kind === "person" && a.artefact.id === person.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(personArtefactAddress(person), info, options)
  }
  const tmux = parseTmuxUri(uri)
  if (tmux) {
    const info = isObject(a.artefact) && a.artefact.kind === "tmux" && a.artefact.id === tmux.id ? (a.artefact as unknown as ArtefactInfo) : null
    return artefactReferenceView(tmuxArtefactAddress(tmux), info, options)
  }
  const rise = parseRiseUri(uri)
  if (rise) {
    const id = `${rise.owner}/${rise.repo}/${rise.path}`
    const info = isObject(a.artefact) && a.artefact.id === id ? (a.artefact as unknown as ArtefactInfo) : null
    const address: ArtefactAddress = { uri: rise.uri, canonical: rise.canonical, kind: "rise", id, bare: canonicalRiseRef(rise.owner, rise.repo, rise.path, rise.commit), query: rise.query, options: rise.options, ...(rise.fragment ? { fragment: rise.fragment } : {}) }
    return artefactReferenceView(address, info, options)
  }
  const foundation = parseFoundationUri(uri)
  if (foundation) {
    const info = isObject(a.foundation) && a.foundation.slug === foundation.slug ? (a.foundation as unknown as FoundationInfo) : null
    return foundationReferenceView(foundation, info, options)
  }
  const wheel = parseWheelRefUri(uri)
  if (wheel) {
    const route = isObject(a.wheelRef) ? a.wheelRef.route : undefined
    return typeof route === "string"
      ? wheelReferenceView(wheel, route, options)
      : unresolvedView(uri, wheel.kind, `Unresolved ${wheel.kind} reference: ${uri}`, wheel.options, wheel.kind)
  }
  const chronicle = parseMiadiChronicleUri(uri)
  if (!chronicle) return null
  const resolution = resolutionOf(a.resolution)
  if (!resolution) return unresolvedView(uri, "chronicle", `Unresolved chronicle reference: ${uri}`, chronicle.options, chronicle.episodePath)
  if (chronicle.artifact === "foundations" && chronicle.artifactName) {
    const own = isObject(a.episodeFoundation) ? a.episodeFoundation : {}
    return episodeFoundationView(
      chronicle,
      resolution,
      { exists: own.exists === true, hasReadme: own.hasReadme !== false, ...(typeof own.title === "string" ? { title: own.title } : {}) },
      options,
    )
  }
  return episodeReferenceView(chronicle, resolution, options)
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * One key for every spelling of the same reference: the destination the
 * scanner reports (`TextReference.href`, escapes already processed) and the
 * href a markdown parser hands the link component (percent-encoded, `//`
 * kept or dropped) map to it. The parts are kept apart as a JSON tuple, so
 * two different references never share a key: joining them with `|` or `&`
 * let `mc.label=a%26mc.show%3Dcard` collide with `mc.label=a&mc.show=card`
 * (jgwill/Miadi#713, V6).
 */
export function referenceKey(href: string): string {
  const text = href.trim()
  const pairs = (query: Record<string, string>) => Object.entries(query).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const artefact = parseArtefactUri(text)
  if (artefact) return JSON.stringify(["artefact", artefact.kind, artefact.id, pairs(artefact.query), pairs(artefact.options), safeDecode(artefact.fragment ?? "")])
  const capability = parseCapabilityUri(text)
  if (capability) return JSON.stringify(["capability", capability.owner, capability.repo, capability.kind, capability.name, pairs(capability.query), pairs(capability.options), safeDecode(capability.fragment ?? "")])
  const feature = parseFeatureUri(text)
  if (feature) return JSON.stringify(["feature", feature.owner, feature.repo, feature.slug, pairs(feature.query), pairs(feature.options), safeDecode(feature.fragment ?? "")])
  const universe = parseUniverseUri(text)
  if (universe) return JSON.stringify(["universe", universe.id, pairs(universe.query), pairs(universe.options), safeDecode(universe.fragment ?? "")])
  const person = parsePersonUri(text)
  if (person) return JSON.stringify(["person", person.id, pairs(person.query), pairs(person.options), safeDecode(person.fragment ?? "")])
  const tmux = parseTmuxUri(text)
  if (tmux) return JSON.stringify(["tmux", tmux.account, tmux.host, tmux.session, pairs(tmux.query), pairs(tmux.options), safeDecode(tmux.fragment ?? "")])
  const rise = parseRiseUri(text)
  if (rise) return JSON.stringify(["rise", rise.owner, rise.repo, rise.path, rise.commit ?? "", pairs(rise.query), pairs(rise.options), safeDecode(rise.fragment ?? "")])
  const foundation = parseFoundationUri(text)
  if (foundation) {
    return JSON.stringify(["foundation", foundation.slug, foundation.file ?? "", pairs(foundation.query), pairs(foundation.options), safeDecode(foundation.fragment ?? "")])
  }
  const wheel = parseWheelRefUri(text)
  if (wheel) return JSON.stringify([wheel.kind, wheel.id, pairs(wheel.query), pairs(wheel.options), safeDecode(wheel.fragment ?? "")])
  const chronicle = parseMiadiChronicleUri(text)
  if (chronicle) {
    return JSON.stringify(["chronicle", chronicle.episodePath, pairs(chronicle.query), pairs(chronicle.options), safeDecode(chronicle.fragment ?? "")])
  }
  return JSON.stringify(["other", safeDecode(text)])
}

export interface PreparedReferenceViews {
  /** The markdown to render: directives folded, bare mentions linked when asked. */
  markdown: string
  /** One view per reference, keyed by `referenceKey`. Ask it with `lookupView`. */
  views: Map<string, ReferenceView>
}

/** References past this many on one page render unresolved, so one text cannot make a server ask a front without bound. */
export const DEFAULT_MAX_REFERENCES = 100

/**
 * Prepare a markdown text for rendering: fold `{{ … }}` directives into
 * links, optionally link bare mentions, then resolve every distinct reference
 * once (at most `concurrency` at a time, at most `maxReferences` in all) and
 * build its view. A renderer then finds each link's view with `lookupView`,
 * synchronously.
 */
export async function prepareReferenceViews(
  markdown: string,
  resolver: ReferenceResolver,
  options: { base?: string; linkBare?: boolean; concurrency?: number; maxReferences?: number } = {},
): Promise<PreparedReferenceViews> {
  let text = transformDirectives(markdown)
  if (options.linkBare) text = linkBareReferences(text)
  // Keyed and resolved by the destination as written: a wheel reference's
  // `uri` is canonical and drops its options and fragment (#713, V3).
  const byKey = new Map<string, string>()
  for (const ref of findTextReferences(text)) {
    if (ref.form === "bare" || ref.form === "directive") continue
    const href = ref.href ?? ref.uri
    const key = referenceKey(href)
    if (!byKey.has(key)) byKey.set(key, href)
  }
  const views = new Map<string, ReferenceView>()
  const limit = options.maxReferences ?? DEFAULT_MAX_REFERENCES
  const entries = [...byKey.entries()]
  for (const [key, uri] of entries.slice(limit)) {
    const view = viewFromAnswer(uri, null, { base: options.base })
    if (view) views.set(key, { ...view, ...(view.kind === "unresolved" ? { reason: `Not resolved: more than ${limit} references on this page` } : {}) })
  }
  const asked = entries.slice(0, limit)
  let next = 0
  const worker = async () => {
    while (next < asked.length) {
      const [key, uri] = asked[next++]!
      let answer: ResolveAnswer | null = null
      try {
        answer = await resolver(uri)
      } catch {
        answer = null
      }
      const view = viewFromAnswer(uri, answer, { base: options.base })
      if (view) views.set(key, view)
    }
  }
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 6, asked.length) }, worker))
  return { markdown: text, views }
}

export { transformDirectives, linkBareReferences, isMiadiChronicleUri, isFoundationUri, isWheelRefUri }
