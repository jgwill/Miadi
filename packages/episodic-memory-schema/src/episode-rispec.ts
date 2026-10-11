/**
 * The chronicle RISPEC contract — a RISE specification held by an episode.
 *
 * A specification lives in a repository, under `rispecs/<feature>/` by the
 * law in `rispecs/AGENTS.md` (`SPEC.md`, `<feature>.spec.md`, `.kin.md`,
 * `.rispec.md`, `STATUS.md`), or in an episode's own vessel (the chronicle is
 * a repository too). Its address is `rise://<owner>/<repo>/<path>[@<commit>]`:
 * the repository and the file, never a host path. Where the repository is
 * checked out is a local map, and a host without one opens GitHub.
 *
 * An episode holds a spec the way it holds a review (jgwill/Miadi#630) and a
 * foundation (#713): one reusable node on the wheel (`rise:<owner>/<repo>/<path>`,
 * kind `miadi_rispec`), an edge naming what the episode does with it
 * (`is-specified-in` when nobody said; `revises` for an edit), and the
 * manifest's own record with the commit the episode stood on. Two fields
 * close the RISE cycle the prototype implies: `derived_from`, the prototype
 * the spec was reverse-engineered from, and `system`, the stateloom system
 * drawing the spec draws on.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   rispecs:
 *     - ref: rise://jgwill/llms-txt/llms-rise-framework.txt
 *       title: RISE Framework for LLMs, v1.3.0
 *       commit: 27cf18f
 *       relation: revises
 *       added: '2026-10-10T…Z'
 *     - ref: rise://jgwill/Miadi/rispecs/episode-120-fork-and-harvest/SPEC.md
 *       derived_from: miadi-prototype:miadi-factory-interface-analysis
 *       system: miadi-chronicle://120/diagrams/plot-threads
 *       relation: is-specified-in
 *
 * A manifest that cites a host path (`/src/Miadi/rispecs/…`, Episode 022) is
 * read as `rise://jgwill/Miadi/rispecs/…` with a diagnostic. Pure — no fs, no
 * fetch. Ref: jgwill/Miadi#769 (A4), jgwill/miadi-orchestration-kit#80 (C6, C7).
 */

export const RISE_REFERENCE_PREFIX = "rise:"

/** Wheel node ids: `rise:<owner>/<repo>/<path>`. */
export const RISE_NODE_PREFIX = "rise:"

/** The wheel metadata kind a spec node carries. */
export const RISPEC_NODE_KIND = "miadi_rispec"

export const DEFAULT_RISPEC_RELATION = "is-specified-in"

export const RISPEC_ENTRY_KEYS = ["ref", "title", "commit", "relation", "derived_from", "system", "added"] as const

const NAME = "[A-Za-z0-9][A-Za-z0-9._-]{0,99}"
const RISE_RE = new RegExp(`^rise:(?:\\/\\/)?(${NAME})\\/(${NAME})\\/((?:[A-Za-z0-9._~-]{1,128}\\/){0,16}[A-Za-z0-9._~-]{1,128})(?:@([A-Za-z0-9._\\/-]{1,80}))?$`, "i")

export interface RiseRef {
  owner: string
  repo: string
  /** Repository-relative, forward slashes. */
  path: string
  commit?: string
  /** `rise://<owner>/<repo>/<path>[@<commit>]`. */
  reference: string
}

/** A host path prefix read as a checkout of `owner/repo`. The host passes its own; this package knows none. */
export interface HostPathRepository {
  prefix: string
  owner: string
  repo: string
}

export interface RiseParseOptions {
  /** Checkouts this host keeps, for manifests that cite a host path instead of a `rise://` address. Default: none. */
  hostPaths?: ReadonlyArray<HostPathRepository>
}

export function riseReference(owner: string, repo: string, path: string, commit?: string): string {
  return `rise://${owner}/${repo}/${path}${commit ? `@${commit}` : ""}`
}

export function riseNodeId(ref: Pick<RiseRef, "owner" | "repo" | "path">): string {
  return `${RISE_NODE_PREFIX}${ref.owner}/${ref.repo}/${ref.path}`
}

/**
 * Read a spec address: `rise://owner/repo/path[@commit]` (the `//` is
 * optional), or a host path one of the checkouts in `options.hostPaths` holds. Null otherwise.
 */
export function parseRiseRef(input: unknown, options: RiseParseOptions = {}): RiseRef | null {
  if (typeof input !== "string") return null
  const raw = input.trim()
  if (!raw) return null
  const m = RISE_RE.exec(raw)
  if (m && m[1] && m[2] && m[3]) {
    const segments = m[3].split("/")
    if (segments.some((s) => s === "." || s === ".." || s.startsWith("."))) return null
    const ref: RiseRef = { owner: m[1], repo: m[2], path: m[3], reference: riseReference(m[1], m[2], m[3], m[4]) }
    if (m[4]) ref.commit = m[4]
    return ref
  }
  if (raw.startsWith("/")) {
    for (const known of options.hostPaths ?? []) {
      if (raw.startsWith(known.prefix)) {
        const path = raw.slice(known.prefix.length).replace(/^\/+/, "")
        if (!path || path.split("/").some((s) => s === "." || s === ".." || s.startsWith("."))) return null
        return { owner: known.owner, repo: known.repo, path, reference: riseReference(known.owner, known.repo, path) }
      }
    }
  }
  return null
}

/** One specification as an episode records it. The keys are the manifest's. */
export interface EpisodeRispecEntry {
  /** `rise://<owner>/<repo>/<path>`, without the commit, which is its own key. */
  ref: string
  title?: string
  /** The commit the episode stood on. */
  commit?: string
  /** What the episode does with it: completes "Episode <relation> Spec". */
  relation?: string
  /** The prototype the spec was reverse-engineered from (`miadi-prototype:<slug>`). */
  derived_from?: string
  /** The stateloom system drawing the spec draws on (`miadi-chronicle://<ep>/diagrams/<name>`). */
  system?: string
  added?: string
}

export interface ObservedEpisodeRispec extends EpisodeRispecEntry {
  /** `rispecs` for a structured entry, `references` for a `rise:` citation. */
  declared: "rispecs" | "references"
  /** Set when the manifest wrote a host path that was read as a repository address. */
  diagnostic?: string
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** Tolerant reader for one `rispecs:` item. Null when it names no spec. */
export function toEpisodeRispecEntry(raw: unknown, options: RiseParseOptions = {}): (EpisodeRispecEntry & { diagnostic?: string }) | null {
  const source = typeof raw === "string" ? raw : typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (source === null) return null
  const r = typeof source === "string" ? { ref: source } : source
  const written = text(r.ref) ?? text(r.path) ?? text(r.file)
  const parsed = parseRiseRef(written, options)
  if (!parsed) return null
  const entry: EpisodeRispecEntry & { diagnostic?: string } = { ref: riseReference(parsed.owner, parsed.repo, parsed.path) }
  if (written && written.startsWith("/")) entry.diagnostic = `host path '${written}' read as ${entry.ref}`
  const title = text(r.title)
  if (title) entry.title = title
  const commit = text(r.commit) ?? parsed.commit
  if (commit) entry.commit = commit
  const relation = text(r.relation)
  if (relation) entry.relation = relation
  const derived = text(r.derived_from) ?? text(r.derivedFrom)
  if (derived) entry.derived_from = derived
  const system = text(r.system)
  if (system) entry.system = system
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/**
 * Every specification a parsed `episode.yaml` holds: the structured `rispecs:`
 * list first, then `rise:` citations in `references:` the list does not
 * already name. One entry per repository file.
 */
export function readEpisodeRispecs(manifest: unknown, options: RiseParseOptions = {}): ObservedEpisodeRispec[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeRispec[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.rispecs) ? m.rispecs : []) {
    const entry = toEpisodeRispecEntry(item, options)
    if (!entry || seen.has(entry.ref)) continue
    seen.add(entry.ref)
    const { diagnostic, ...rest } = entry
    out.push({ ...rest, declared: "rispecs", ...(diagnostic ? { diagnostic } : {}) })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    if (typeof reference !== "string" || !/^rise:/i.test(reference.trim())) continue
    const entry = toEpisodeRispecEntry(reference)
    if (!entry || seen.has(entry.ref)) continue
    seen.add(entry.ref)
    out.push({ ...entry, declared: "references" })
  }
  return out
}
