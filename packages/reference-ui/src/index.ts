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
  type ChronicleResolution,
  type ParsedChronicleUri,
  type ParsedFoundationUri,
  type ParsedWheelRef,
} from "@miadi/inquiry-weave/references"

export type ReferenceScheme = "chronicle" | "foundation" | "ceremony" | "circle"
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

export interface UnresolvedReferenceView extends ViewBase {
  kind: "unresolved"
  scheme: ReferenceScheme
  /** Why, for the title attribute. */
  reason: string
}

export type ReferenceView = EpisodeReferenceView | FoundationReferenceView | WheelReferenceView | UnresolvedReferenceView

/** True for the four schemes this package renders. */
export function isReferenceUri(url: string | undefined): boolean {
  return isMiadiChronicleUri(url) || isFoundationUri(url) || isWheelRefUri(url)
}

/**
 * A markdown renderer's URL filter that lets the four schemes through and
 * hands everything else to the host's own filter. react-markdown strips
 * unknown schemes by default, which would blank every reference.
 */
export function referenceUrlTransform(fallback: (url: string) => string): (url: string) => string {
  return (url) => (isReferenceUri(url) ? url : fallback(url))
}

const absolute = (route: string, base?: string) => (base && route.startsWith("/") ? `${base.replace(/\/+$/, "")}${route}` : route)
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
  const { target, waypoints } = resolution
  if (!target.resolved || !target.route || !target.name) {
    return unresolvedView(parsed.uri, "chronicle", `Unresolved chronicle reference: ${parsed.uri}`, parsed.options, parsed.episodePath)
  }
  return {
    kind: "episode",
    ...base(parsed.uri, parsed.options, parsed.episodePath),
    href: absolute(target.route, options.base),
    badge: target.number !== undefined ? `ep ${pad(target.number)}` : target.name,
    name: target.name,
    ...(target.title ? { title: target.title } : {}),
    ...(target.date ? { date: target.date } : {}),
    ...(target.direction ? { direction: target.direction } : {}),
    ...(target.theme ? { theme: target.theme } : {}),
    via: waypoints.map((w) => (w.number !== undefined ? `ep ${w.number}` : w.segment)),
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
  if (!info || !info.exists) {
    return unresolvedView(parsed.uri, "foundation", `Unresolved foundation reference: ${parsed.uri}`, parsed.options, fallback)
  }
  return {
    kind: "foundation",
    ...base(parsed.uri, parsed.options, info.title && !parsed.file ? info.title : fallback),
    href: absolute(info.route ?? foundationRoute(parsed), options.base),
    slug: parsed.slug,
    ...(parsed.file ? { file: parsed.file } : {}),
    ...(info.title ? { title: info.title } : {}),
    ...(info.version ? { version: info.version } : {}),
    fields: info.fields ?? [],
  }
}

/**
 * An episode's own packet, `miadi-chronicle:<ep>/foundations/<topic>`: a
 * foundation chip whose page is the episode room opened on the packet README.
 */
export function episodeFoundationView(
  parsed: ParsedChronicleUri,
  resolution: ChronicleResolution,
  info: { title?: string; exists: boolean },
  options: { base?: string } = {},
): FoundationReferenceView | UnresolvedReferenceView {
  const topic = parsed.artifactName ?? ""
  const episode = episodeReferenceView(parsed, resolution, options)
  if (episode.kind !== "episode" || !info.exists || !topic) {
    return unresolvedView(parsed.uri, "chronicle", `Unresolved episode foundation: ${parsed.uri}`, parsed.options, topic || parsed.episodePath)
  }
  const room = resolution.target.route!.split("#")[0]!
  return {
    kind: "foundation",
    ...base(parsed.uri, parsed.options, info.title ?? topic),
    href: absolute(`${room}?file=${encodeURIComponent(`foundations/${topic}/README.md`)}`, options.base),
    slug: topic,
    ...(info.title ? { title: info.title } : {}),
    fields: [],
    episode: episode.badge,
  }
}

export function wheelReferenceView(parsed: ParsedWheelRef, route: string, options: { base?: string } = {}): WheelReferenceView {
  return {
    kind: "wheel",
    wheel: parsed.kind,
    id: parsed.id,
    href: absolute(route, options.base),
    ...base(parsed.uri, parsed.options, parsed.kind),
  }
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
  return `mr-ref mr-ref--${view.show} mr-ref--${view.kind}${dir}${highlight} not-prose`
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
  const label = view.label || text || view.fallback
  switch (view.kind) {
    case "unresolved":
      return { badge: view.scheme === "foundation" ? "◇" : "⟐", label, note: "(unresolved)", tooltip: view.reason }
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
      const meta = [view.file ?? "", view.fields.slice(0, 3).join(" · "), view.version ? `v${view.version}` : ""].filter(Boolean).join(" · ")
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
  episodeFoundation?: { slug: string; title?: string; exists: boolean }
  wheelRef?: { kind: "ceremony" | "circle"; id: string; route: string }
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
  origin: string
  fetch?: typeof fetch
  timeoutMs?: number
  /** Extra fetch options, e.g. `{ next: { revalidate: 300 } }` on Next.js. */
  init?: RequestInit & Record<string, unknown>
}): ReferenceResolver {
  const origin = options.origin.replace(/\/+$/, "")
  const doFetch = options.fetch ?? fetch
  return async (uri) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000)
    try {
      const response = await doFetch(`${origin}/api/chronicle/resolve?uri=${encodeURIComponent(uri)}`, {
        ...options.init,
        signal: controller.signal,
        headers: { accept: "application/json", ...(options.init?.headers as Record<string, string> | undefined) },
      })
      if (!response.ok) return null
      return (await response.json()) as ResolveAnswer
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}

/** The view a resolver's answer makes for one URI. `base` makes relative routes absolute. */
export function viewFromAnswer(uri: string, answer: ResolveAnswer | null, options: { base?: string } = {}): ReferenceView | null {
  const foundation = parseFoundationUri(uri)
  if (foundation) return foundationReferenceView(foundation, answer?.foundation ?? null, options)
  const wheel = parseWheelRefUri(uri)
  if (wheel) {
    return answer?.wheelRef?.route
      ? wheelReferenceView(wheel, answer.wheelRef.route, options)
      : unresolvedView(uri, wheel.kind, `Unresolved ${wheel.kind} reference: ${uri}`, wheel.options, wheel.kind)
  }
  const chronicle = parseMiadiChronicleUri(uri)
  if (!chronicle) return null
  if (!answer?.resolution) return unresolvedView(uri, "chronicle", `Unresolved chronicle reference: ${uri}`, chronicle.options, chronicle.episodePath)
  if (chronicle.artifact === "foundations" && chronicle.artifactName) {
    return episodeFoundationView(chronicle, answer.resolution, answer.episodeFoundation ?? { exists: false }, options)
  }
  return episodeReferenceView(chronicle, answer.resolution, options)
}

export interface PreparedReferenceViews {
  /** The markdown to render: directives folded, bare mentions linked when asked. */
  markdown: string
  /** One view per link href the markdown holds. */
  views: Map<string, ReferenceView>
}

/**
 * Prepare a markdown text for rendering: fold `{{ … }}` directives into
 * links, optionally link bare mentions, then resolve every reference href
 * once (at most `concurrency` at a time) and build its view. A renderer then
 * looks each link's href up in `views`, synchronously.
 */
export async function prepareReferenceViews(
  markdown: string,
  resolver: ReferenceResolver,
  options: { base?: string; linkBare?: boolean; concurrency?: number } = {},
): Promise<PreparedReferenceViews> {
  let text = transformDirectives(markdown)
  if (options.linkBare) text = linkBareReferences(text)
  const uris = [...new Set(findTextReferences(text).filter((r) => r.form !== "bare").map((r) => hrefOf(text, r)))]
  const views = new Map<string, ReferenceView>()
  let next = 0
  const worker = async () => {
    while (next < uris.length) {
      const uri = uris[next++]!
      const view = viewFromAnswer(uri, await resolver(uri), { base: options.base })
      if (view) views.set(uri, view)
    }
  }
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 6, uris.length) }, worker))
  return { markdown: text, views }
}

/**
 * The href a markdown parser will hand the link renderer for a reference: the
 * destination as written, which for a wheel reference the scanner reports in
 * canonical form. Taken from the raw source so the lookup key matches.
 */
function hrefOf(text: string, ref: { raw: string; uri: string; form: string }): string {
  if (ref.form === "link") {
    const m = /\]\(\s*<?([^\s<>)]+)>?/.exec(ref.raw)
    if (m) return m[1]!
  }
  if (ref.form === "autolink") return ref.raw.slice(1, -1)
  return ref.uri
}

export { transformDirectives, linkBareReferences, isMiadiChronicleUri, isFoundationUri, isWheelRefUri }
